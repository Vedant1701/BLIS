"""Exercise startup twice, DB isolation and persistence on a temporary BLIS cluster."""
import os
import secrets
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
import psycopg


class LocalDatabase(unittest.TestCase):
    def test_postgres_restart(self):
        for port in (8000, 55432):
            with socket.socket() as sock:
                if sock.connect_ex(("127.0.0.1", port)) == 0:
                    self.skipTest(f"Stop the local service on port {port} before the restart test.")
        if sys.platform == "win32":
            import ctypes
            if ctypes.windll.shell32.IsUserAnAdmin():
                self.skipTest("Run PostgreSQL as a regular user.")
        with tempfile.TemporaryDirectory(prefix="BLIS local ") as temp, patch.dict(
            os.environ, {"LOCALAPPDATA": temp}
        ):
            self.run_check(Path(temp))

    def run_check(self, root):
        command = [sys.executable, str(Path(__file__).with_name("local_db.py"))]

        def launch(*args):
            subprocess.run([*command, *args], check=True, timeout=90)

        def api():
            proc = subprocess.Popen([*command, "api"])
            try:
                for _ in range(100):
                    if proc.poll() is not None:
                        self.fail("API startup failed")
                    try:
                        if client.get("/health").json() == {"ok": True}:
                            return proc
                    except httpx.HTTPError:
                        pass
                    time.sleep(0.1)
                self.fail("API health check timeout")
            except BaseException:
                stop_api(proc)
                raise

        def stop_api(proc):
            if proc is not None and proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=15)

        proc = None
        with httpx.Client(base_url="http://127.0.0.1:8000/api",
                          headers={"Origin": "http://localhost:3000", "X-BLIS": "1"},
                          trust_env=False, timeout=5) as client:
            try:
                launch("start")
                launch("start")
                launch("status")
                key = (root / "BLIS/postgres-local/blis.key").read_text().strip()
                with self.assertRaises(psycopg.OperationalError):
                    psycopg.connect(host="127.0.0.1", port=55432, dbname="blis_test",
                                    user="blis", password=key, connect_timeout=3)
                proc = api()
                credentials = {"email": "sample@example.test", "password": secrets.token_urlsafe(20)}
                from main import Register, create_user
                with patch.dict(os.environ, {"DATABASE_URL": f"postgresql://blis:{key}@127.0.0.1:55432/blis"}):
                    create_user(Register(**credentials, name="Demo"))
                self.assertEqual(client.post("/login", json=credentials).status_code, 200)
                client.headers["X-Account"] = client.get("/me").json()["id"]
                endpoint = "/workspace/citizen"
                for table, fields in (
                    ("cases", {"title":"Fictional case"}),
                    ("drafts", {"title":"Outline", "body":"Fictional details"}),
                    ("messages", {"question":"BNSS 173"}),
                ):
                    self.assertEqual(client.post(endpoint+"/"+table, json=fields).status_code, 201)
                before = client.get(endpoint).json()
                self.assertEqual(len(before["activity"]), 2)
                self.assertEqual(before["questions"], ["BNSS 173"])
                self.assertEqual(before["messages"][0]["sources"][0]["page"], 69)
                ref = {"act": "COI", "section": "21A", "revision": before["researchRevision"]}
                self.assertEqual(client.put(endpoint+"/reading-list", json=ref).status_code, 200)
                case = next(r for r in before["activity"] if r["kind"] == "Case")
                result = client.put(endpoint+"/cases/"+str(case["id"]), json={
                    "title": "Changed case", "body": "Private note", "status": "On hold",
                    "hearing": "2028-02-29", "revision": case["revision"],
                })
                self.assertEqual(result.status_code, 200)
                before = client.get(endpoint).json()
                self.assertIn(result.json(), before["activity"])
                self.assertEqual(before["bookmarks"], [ref])
                stop_api(proc)
                launch("stop")
                proc = api()
                self.assertEqual(client.get(endpoint).json(), before)
                self.assertEqual(client.post("/logout").status_code, 200)
                self.assertEqual(client.get(endpoint).status_code, 401)
                self.assertEqual(client.post("/login", json=credentials).status_code, 200)
                self.assertEqual(client.get(endpoint).json(), before)
            finally:
                stop_api(proc)
                launch("stop")


if __name__ == "__main__":
    unittest.main()
