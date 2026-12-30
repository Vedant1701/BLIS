"""Manage a separate, local PostgreSQL cluster for the BLIS development app."""
import argparse
import os
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

import psycopg
from psycopg import sql

HERE = Path(__file__).resolve().parent
HOME = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "BLIS" / "postgres-local"
DATA = HOME / "data"
LOG = HOME / "postgres.log"
HOST, PORT = "127.0.0.1", 55432
ADMIN = "blis_local_owner"
DATABASES = ("blis", "blis_test")
TABLES = {"users", "sessions", "activity", "messages", "login_attempts", "legal_sections",
          "consultations", "catalogue", "audit_events", "email_challenges", "reading_list"}


def binaries():
    """Use the installed major version matching the existing private cluster."""
    stored = DATA / "PG_VERSION"
    major = stored.read_text().strip() if stored.exists() else None
    candidates = []
    if os.getenv("BLIS_PG_BIN"):
        candidates.append(Path(os.environ["BLIS_PG_BIN"]))
    if os.name == "nt":
        root = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "PostgreSQL"
        candidates += [root / n / "bin" for n in ("16", "17", "18")]
    if path := shutil.which("pg_ctl"):
        candidates.append(Path(path).parent)
    if os.name != "nt":
        candidates += [Path("/usr/lib/postgresql") / n / "bin" for n in ("16", "17", "18")]
    suffix = ".exe" if os.name == "nt" else ""
    for folder in candidates:
        ctl = folder / ("pg_ctl" + suffix)
        init = folder / ("initdb" + suffix)
        if not (ctl.is_file() and init.is_file()):
            continue
        version = subprocess.check_output([ctl, "--version"], text=True).split()[2].split(".")[0]
        if version == major or (not major and version in ("16", "17", "18")):
            return str(ctl), str(init)
    raise SystemExit(f"Install PostgreSQL {major or '16'} with server tools, or set BLIS_PG_BIN to its bin folder.")


def password(name):
    return (HOME / (name + ".key")).read_text(encoding="ascii").strip()


def initialize_cluster(init):
    HOME.mkdir(mode=0o700, parents=True, exist_ok=True)
    if DATA.exists() and not (DATA / "PG_VERSION").exists():
        raise SystemExit(f"Incomplete database folder. Inspect {DATA} before continuing.")
    for name in (ADMIN, *DATABASES):
        path = HOME / (name + ".key")
        if not path.exists():
            if DATA.exists():
                raise SystemExit(f"Missing local key {path}. Restore the original local files.")
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
                file.write(secrets.token_urlsafe(32) + "\n")
    if DATA.exists():
        return
    subprocess.run([init, "-D", DATA, "-U", ADMIN, "-E", "UTF8", "--no-locale",
                    "-A", "scram-sha-256", "--pwfile", HOME / (ADMIN + ".key")],
                   check=True, stdout=subprocess.DEVNULL)
    with (DATA / "postgresql.conf").open("a", encoding="ascii") as file:
        file.write(f"\nlisten_addresses = '{HOST}'\nport = {PORT}\nunix_socket_directories = ''\n")


def running(ctl):
    if not (DATA / "PG_VERSION").is_file():
        return False
    result = subprocess.run([ctl, "-D", DATA, "status"], stdout=subprocess.DEVNULL)
    if result.returncode not in (0, 3):
        raise SystemExit(f"Could not check PostgreSQL. See {LOG}")
    return result.returncode == 0


def db_url(name):
    return f"postgresql://{name}:{password(name)}@{HOST}:{PORT}/{name}"


def create_databases():
    with psycopg.connect(host=HOST, port=PORT, dbname="postgres", user=ADMIN,
                         password=password(ADMIN), autocommit=True, connect_timeout=5) as db:
        actual = Path(db.execute("SHOW data_directory").fetchone()[0])
        if not actual.samefile(DATA):
            raise SystemExit("Unexpected PostgreSQL server. No database was changed.")
        for name in DATABASES:
            identifier = sql.Identifier(name)
            role = db.execute("SELECT rolsuper,rolcreatedb,rolcreaterole,rolcanlogin FROM pg_roles "
                              "WHERE rolname=%s", (name,)).fetchone()
            if role is None:
                db.execute(sql.SQL("CREATE ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD {}")
                           .format(identifier, sql.Literal(password(name))))
            elif role != (False, False, False, True):
                raise SystemExit(f"Unexpected privileges for role {name}.")
            owner = db.execute("SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=%s",
                               (name,)).fetchone()
            if not owner:
                db.execute(sql.SQL("CREATE DATABASE {} OWNER {}").format(identifier, identifier))
            elif owner[0] != name:
                raise SystemExit(f"Unexpected owner for {name}.")
            db.execute(sql.SQL("REVOKE CONNECT ON DATABASE {} FROM PUBLIC").format(identifier))


def check_databases(install=False):
    for name in DATABASES:
        with psycopg.connect(db_url(name), connect_timeout=5) as db:
            if install:
                db.execute("SELECT pg_advisory_xact_lock(8832562)")
                db.execute((HERE / "schema.sql").read_text(encoding="utf8"))
            names = {row[0] for row in db.execute(
                "SELECT tablename FROM pg_tables WHERE schemaname='public'")}
            if missing := TABLES - names:
                raise SystemExit(f"{name} is missing tables {sorted(missing)}")
            db.execute("SELECT id,name,email,role,password_hash FROM users LIMIT 0")
            print(f"{name} ready on {HOST}:{PORT} - {len(TABLES)} BLIS tables")


def start():
    ctl, init = binaries()
    initialize_cluster(init)
    if not running(ctl):
        subprocess.run([ctl, "-D", DATA, "-l", LOG, "-w", "start"], check=True)
    create_databases()
    check_databases(install=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["start", "status", "stop", "api", "test", "staff"],
                        default="api", nargs="?")
    parser.add_argument("staff_args", nargs="*")
    args = parser.parse_args()
    if args.action in ("stop", "status"):
        ctl, _ = binaries()
        if not running(ctl):
            print("BLIS PostgreSQL is stopped.")
            return
        if args.action == "stop":
            subprocess.run([ctl, "-D", DATA, "-m", "fast", "-w", "stop"], check=True)
        else:
            check_databases()
        return
    start()
    os.environ["DATABASE_URL"] = db_url("blis_test" if args.action == "test" else "blis")
    if args.action == "api":
        import uvicorn
        print("Check http://127.0.0.1:8000/api/health - Ctrl+C stops the API.")
        uvicorn.run("main:app", host=HOST, port=8000, timeout_keep_alive=30)
    elif args.action == "test":
        subprocess.run([sys.executable, "-m", "unittest", "-v", "test_api", "test_research", "test_portals", "test_onboarding"], cwd=HERE, check=True)
    elif args.action == "staff":
        subprocess.run([sys.executable, "provision.py", *args.staff_args], cwd=HERE, check=True)


if __name__ == "__main__":
    try:
        main()
    except (psycopg.Error, subprocess.CalledProcessError, OSError) as exc:
        print(f"BLIS database error. Check {LOG} and port {PORT}.", file=sys.stderr)
        raise SystemExit(str(exc)) from None
