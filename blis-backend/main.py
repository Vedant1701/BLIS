"""BLIS account and private workspace API. Run behind the Next.js rewrite."""
import hashlib
import os
import re
import secrets
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

import mail_codes
import portals
from portals import Input, Name, Title
import research
import authorities
import evidence
import semantic
import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import Field, StringConstraints, field_validator

hasher = PasswordHasher()
dummy_hash = hasher.hash(secrets.token_hex(32))
cookie = "blis_session"
ttl = 8 * 3600
Role = Literal["citizen", "advocate", "admin"]


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=5)


def initialize():
    with connect() as db:
        db.execute("SELECT pg_advisory_xact_lock(8832562)")
        db.execute(Path(__file__).with_name("schema.sql").read_text(encoding="utf8"))
        research.seed(db)
        portals.seed(db)


@asynccontextmanager
async def lifespan(app):
    initialize()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method != "GET" and (
        request.headers.get("x-blis") != "1"
        or request.headers.get("origin") not in os.getenv(
            "APP_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
        ).split(",")
    ):
        return JSONResponse({"detail": "Untrusted request."}, status_code=403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"detail": "Check the required fields and their lengths."}, 422)


@app.exception_handler(psycopg.Error)
async def unavailable(request, exc):
    return JSONResponse({"detail": "Database unavailable. Please retry."}, 503)


class Address(Input):
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

    @field_validator("email", mode="before")
    @classmethod
    def normalize(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class Login(Address):
    password: str = Field(min_length=12, max_length=128)

    @field_validator("password")
    @classmethod
    def nonempty(cls, value):
        if not value.strip():
            raise ValueError("Blank password")
        return value


class Register(Login):
    name: Name


class SignIn(Login):
    portal: Role | None = None


Code = Annotated[str, Field(pattern=r"^[0-9]{8}$")]


class Challenge(Address):
    purpose: Literal["citizen", "advocate", "reset", "verify"]

    @field_validator("email")
    @classmethod
    def single_address(cls, value):
        if not re.fullmatch(r"[a-z0-9_.+%-]+@[a-z0-9.-]+[.][a-z0-9-]+", value):
            raise ValueError("Use one email address")
        return value


class Signup(Register):
    code: Code


class Application(Signup):
    enrollment: Name
    city: Name
    practice: Literal["Civil law", "Consumer law", "Family law"]


class Reset(Login):
    code: Code


class Identity(Input):
    name: Name


class Confirmation(Input):
    code: Code


class Profile(portals.Version):
    name: Name
    city: Name
    practice: Literal["Civil law", "Consumer law", "Family law"]
    summary: str = Field(max_length=1000)


class Preferences(Input):
    dark: bool
    language: Literal["English", "Hindi", "Marathi", "Tamil", "Telugu", "Bengali"]


class Case(Input):
    title: Title


class Draft(Case):
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10000)]


Act = Literal["BNS", "BNSS", "BSA", "RTI", "CPA"]


class Reference(Input):
    act: Literal["BNS", "BNSS", "BSA", "RTI", "CPA", "COI", "RTE", "LSA"]
    section: (Annotated[int, Field(strict=True, ge=1, le=531)] |
              Annotated[str, Field(pattern=r"^[1-9][0-9]{0,2}[A-Z]{0,2}$")])
    revision: str = Field(pattern=r"^[a-f0-9]{64}$")


class Message(Input):
    language: Literal["English", "Hindi", "Marathi"] = "English"
    context: Reference | None = None
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)]


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def create_user(data: Register, role: Role = "citizen"):
    with connect() as db:
        db.execute("DELETE FROM email_challenges WHERE email=%s", (data.email,))
        user = db.execute(
            """INSERT INTO users(id,name,email,password_hash,role) VALUES (%s,%s,%s,%s,%s)
               ON CONFLICT(email) DO NOTHING RETURNING id""",
            (uuid.uuid4(), data.name, data.email, hasher.hash(data.password), role),
        ).fetchone()
        if not user:
            raise HTTPException(409, "Email already registered. Sign in instead.")
    return {"created": True}


@app.get("/api/health")
def health():
    with connect() as db:
        db.execute("SELECT 1 FROM users LIMIT 1")
    return {"ok": True}


@app.post("/api/register", status_code=201)
def register(data: Signup):
    return enroll(data, "citizen")


@app.post("/api/apply", status_code=201)
def apply(data: Application):
    return enroll(data, "advocate")


@app.post("/api/code")
def send_code(data: Challenge):
    with connect() as db:
        return mail_codes.issue(db, data.email, data.purpose)


def enroll(data, role):
    with connect() as db:
        mail_codes.consume(db, data.email, role, data.code)
        advocate = role == "advocate"
        profile = Jsonb(dict(name=data.name, city=data.city, practice=data.practice,
                             summary="")) if advocate else None
        saved = db.execute(
            """INSERT INTO users(id,name,email,password_hash,role,email_verified,admission,enrollment,profile)
               VALUES (%s,%s,%s,%s,%s,true,%s,%s,%s)
               ON CONFLICT(email) DO UPDATE SET name=excluded.name,password_hash=excluded.password_hash,
               admission='Pending', enrollment=excluded.enrollment,profile=excluded.profile,
               revision=users.revision+1
               WHERE users.admission='Rejected' AND users.enabled AND excluded.role='advocate'
               RETURNING id""",
            (uuid.uuid4(), data.name, data.email, hasher.hash(data.password), role,
             "Pending" if advocate else "Approved", data.enrollment if advocate else None, profile)
        ).fetchone()
        if not saved:
            db.commit()
            raise HTTPException(409, "Email already registered. Sign in instead.")
        db.execute("DELETE FROM email_challenges WHERE email=%s AND purpose='reset'", (data.email,))
    return {"created": True, "pending": advocate}


@app.post("/api/reset")
def reset(data: Reset):
    with connect() as db:
        mail_codes.consume(db, data.email, "reset", data.code)
        db.execute("DELETE FROM login_attempts WHERE email=%s", (data.email,))
        changed = db.execute(
            """UPDATE users SET password_hash=%s,email_verified=true
               WHERE email=%s AND enabled RETURNING id""",
            (hasher.hash(data.password), data.email)).fetchone()
        if changed:
            db.execute("DELETE FROM sessions WHERE owner_id=%s", (changed["id"],))
    return {"processed": True}


@app.post("/api/login")
def login(data: SignIn, request: Request, response: Response):
    with connect() as db:
        db.execute("DELETE FROM login_attempts WHERE until <= now()")
        count = db.execute(
            """INSERT INTO login_attempts VALUES (%s,1,now()+interval '10 minutes')
               ON CONFLICT(email) DO UPDATE SET attempts=login_attempts.attempts+1
               RETURNING attempts""", (data.email,),
        ).fetchone()["attempts"]
        if count > 8:
            raise HTTPException(429, "Too many attempts. Try again in ten minutes.")
        user = db.execute("SELECT id,password_hash,role,admission FROM users WHERE email=%s AND enabled FOR UPDATE",
                          (data.email,)).fetchone()
        try:
            valid = hasher.verify(user["password_hash"] if user else dummy_hash, data.password)
        except VerifyMismatchError:
            valid = False
        if valid and user:
            if data.portal and data.portal != user["role"]:
                raise HTTPException(403, "Select the portal for your account.")
            if user["admission"] == "Pending":
                raise HTTPException(403, "Application pending administrator approval.")
            if user["admission"] == "Rejected":
                raise HTTPException(403, "Application declined. Submit a new application to reapply.")
            token = secrets.token_urlsafe(32)
            db.execute("DELETE FROM login_attempts WHERE email=%s", (data.email,))
            db.execute("DELETE FROM sessions WHERE expires_at<=now() OR digest=%s",
                       (digest(request.cookies.get(cookie, "")),))
            db.execute("INSERT INTO sessions VALUES (%s,%s,now()+%s*interval '1 second')",
                       (digest(token), user["id"], ttl))
            response.set_cookie(cookie, token, max_age=ttl, httponly=True, samesite="lax",
                                secure=os.getenv("COOKIE_SECURE", "0") == "1", path="/")
            return {"role": user["role"]}
    # Commit the failed attempt before raising.
    raise HTTPException(401, "Email or password is incorrect.")


@app.post("/api/logout")
def logout(request: Request, response: Response):
    with connect() as db:
        db.execute("DELETE FROM sessions WHERE digest=%s",
                   (digest(request.cookies.get(cookie, "")),))
    response.delete_cookie(cookie, path="/")
    return {"signedOut": True}


def session(request: Request):
    with connect() as db:
        user = db.execute(
            """SELECT id,name,email,role,dark,language,profile,email_verified FROM users
               JOIN sessions ON owner_id=id WHERE digest=%s AND expires_at>now() AND enabled AND admission='Approved'""",
            (digest(request.cookies.get(cookie, "")),),
        ).fetchone()
        yield db, user


def private(request: Request, auth=Depends(session, scope="function")):
    user = auth[1]
    if not user:
        raise HTTPException(401, "Sign in to continue.")
    account = request.headers.get("x-account")
    refreshing = request.url.path.endswith("/portal") and account is not None
    if (request.method != "GET" or refreshing) and account != str(user["id"]):
        raise HTTPException(409, "Account changed. Refresh this page.")
    return auth


@app.get("/api/session")
def session_status(auth=Depends(session, scope="function")):
    return {"user": auth[1]}


def workspace(role: Role, auth=Depends(private)):
    if auth[1]["role"] != role:
        raise HTTPException(403, "This workspace is restricted.")
    return auth


def personal(auth=Depends(workspace)):
    if auth[1]["role"] == "admin":
        raise HTTPException(403, "Only citizens and advocates have case files.")
    return auth


@app.get("/api/me")
def me(auth=Depends(private)):
    return auth[1]


def saved_items(db, owner):
    return db.execute("""SELECT act, identifier AS section, revision FROM reading_list
                         WHERE owner_id=%s ORDER BY saved_at DESC,act,identifier""", (owner,)).fetchall()


@app.put("/api/workspace/{role}/reading-list")
def bookmark(data: Reference, auth=Depends(personal)):
    db, user = auth
    if data.revision != research.CURRENT or not research.exists(data.act, data.section):
        raise HTTPException(409, "Unknown or outdated provision. Please search again.")
    db.execute("""INSERT INTO reading_list (owner_id, act, identifier, revision)
                  VALUES (%s,%s,%s,%s) ON CONFLICT (owner_id,act,identifier)
                  DO UPDATE SET revision=excluded.revision, saved_at=now()""",
               (user["id"], data.act, str(data.section), data.revision))
    return {"bookmarks": saved_items(db, user["id"])}


@app.delete("/api/workspace/{role}/reading-list")
def unbookmark(data: Reference, auth=Depends(personal)):
    db, user = auth
    db.execute("""DELETE FROM reading_list WHERE owner_id=%s AND act=%s
                  AND identifier=%s AND revision=%s""",
               (user["id"], data.act, str(data.section), data.revision))
    return {"bookmarks": saved_items(db, user["id"])}


@app.get("/api/workspace/{role}")
def load(auth=Depends(workspace)):
    db, user = auth
    owner = (user["id"],)
    activity = db.execute(
        "SELECT id,title,kind,body,status,hearing,revision FROM activity WHERE owner_id=%s ORDER BY id DESC",
        owner,
    ).fetchall()
    rows = db.execute("SELECT question,research FROM messages WHERE owner_id=%s ORDER BY id", owner)
    messages = [{"question": r["question"], **(r["research"] or research.no_match(
        "Saved before section search was added. Ask again to look up the source."))} for r in rows]
    return {"user": user, "activity": activity, "portal": portals.snapshot(db, user), "questions": [r["question"] for r in messages],
            "messages": messages, "bookmarks": saved_items(db, user["id"]) if user["role"] != "admin" else [],
            "topics": authorities.catalogue() if user["role"] != "admin" else [],
            "researchRevision":research.CURRENT, "passagesReady":bool(semantic.load(research.REVISION)),
            "evidenceReady": bool(semantic.load(research.REVISION) and evidence.enabled())}


@app.post("/api/workspace/{role}/cases", status_code=201)
def add_case(data: Case, auth=Depends(personal)):
    db, user = auth
    return db.execute(
        """INSERT INTO activity(owner_id,kind,title,body,status) VALUES (%s,'Case',%s,'','Open')
           RETURNING id,title,kind,body,status,hearing,revision""", (user["id"], data.title)
    ).fetchone()


@app.post("/api/workspace/{role}/drafts", status_code=201)
def add_draft(data: Draft, auth=Depends(personal)):
    db, user = auth
    return db.execute(
        """INSERT INTO activity(owner_id,kind,title,body) VALUES (%s,'Draft document',%s,%s)
           RETURNING id,title,kind,body,status,hearing,revision""", (user["id"], data.title, data.body)
    ).fetchone()


@app.post("/api/workspace/{role}/messages", status_code=201)
def ask(data: Message, auth=Depends(workspace)):
    db, user = auth
    if user["role"] != "citizen":
        raise HTTPException(403, "Citizen chat only.")
    reply = research.search(db, data.question, data.language, data.context)
    db.execute("INSERT INTO messages(owner_id,question,research) VALUES (%s,%s,%s)",
               (user["id"], data.question, Jsonb(reply)))
    return {"question": data.question, **reply}


@app.post("/api/workspace/{role}/search")
def search_sections(data: Message, auth=Depends(personal)):
    return research.search(auth[0], data.question, data.language, data.context)


class FollowUp(Input):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=350)]
    act: Act
    section: int = Field(ge=1, le=531)
    revision: str = Field(min_length=64, max_length=64)


@app.post("/api/workspace/{role}/evidence")
def supporting_text(data: FollowUp, auth=Depends(personal)):
    index = semantic.load(research.REVISION)
    if not index or not evidence.enabled():
        raise HTTPException(503, "The local evidence model is unavailable.")
    if data.revision != index.revision:
        raise HTTPException(409, "The source edition changed. Run the original search again.")
    key = (data.act, data.section)
    if key not in research.ROWS:
        raise HTTPException(422, "Unknown section.")
    page = research.ROWS[key][0]
    row = auth[0].execute(
        "SELECT pdf_page FROM legal_sections WHERE revision=%s AND act=%s AND section_no=%s",
        (research.REVISION, *key)).fetchone()
    if not row or row["pdf_page"] != page:
        raise HTTPException(409, "Could not verify the source page.")
    try:
        match = evidence.select(index, key, data.question)
    except BlockingIOError:
        raise HTTPException(429, "The local model is busy. Retry shortly.")
    except (RuntimeError, ValueError, OSError, ImportError):
        raise HTTPException(503, "The local model could not read the source. Open the PDF instead.")
    if not match or match["page"] != page:
        return {"result": None}
    return {"result": match}


@app.put("/api/workspace/{role}/identity")
def identity(data: Identity, auth=Depends(workspace)):
    db, user = auth
    db.execute("UPDATE users SET name=%s WHERE id=%s", (data.name, user["id"]))
    return data


@app.post("/api/workspace/{role}/verify")
def verify_email(data: Confirmation, auth=Depends(workspace)):
    db, user = auth
    mail_codes.consume(db, user["email"], "verify", data.code)
    db.execute("UPDATE users SET email_verified=true WHERE id=%s", (user["id"],))
    return {"email_verified": True}


@app.put("/api/workspace/{role}/preferences")
def preferences(data: Preferences, auth=Depends(workspace)):
    db, user = auth
    db.execute("UPDATE users SET dark=%s,language=%s WHERE id=%s",
               (data.dark, data.language, user["id"]))
    return data


@app.put("/api/workspace/{role}/profile")
def save_profile(data: Profile, auth=Depends(workspace)):
    db, user = auth
    if user["role"] != "advocate":
        raise HTTPException(403, "Advocate profile only.")
    profile = data.model_dump(exclude={"revision"})
    changed = db.execute(
        """UPDATE users SET profile=%s, listing='Private', revision=revision+1
           WHERE id=%s AND revision=%s RETURNING id""",
        (Jsonb(profile), user["id"], data.revision),
    ).fetchone()
    if not changed:
        raise portals.conflict()
    return {"profile": profile, "portal": portals.snapshot(db, user)}


@app.delete("/api/workspace/{role}/messages")
def clear_questions(auth=Depends(personal)):
    db, user = auth
    db.execute("DELETE FROM messages WHERE owner_id=%s", (user["id"],))
    return {"cleared": True}


@app.delete("/api/workspace/{role}/history")
def clear_history(auth=Depends(personal)):
    db, user = auth
    clear_questions(auth)
    db.execute("DELETE FROM reading_list WHERE owner_id=%s", (user["id"],))
    db.execute("DELETE FROM activity WHERE owner_id=%s", (user["id"],))
    return {"cleared": True}


app.include_router(portals.routes(workspace, personal))
