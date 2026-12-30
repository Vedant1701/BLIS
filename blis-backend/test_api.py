"""Integration tests against a local disposable PostgreSQL database."""
import os
import unittest
import uuid
from unittest.mock import patch
from urllib.parse import urlparse

from fastapi.testclient import TestClient

from main import Register, app, connect, cookie, create_user, digest


def issue(client, email, purpose):
    with patch("mail_codes.deliver") as send:
        result = client.post("/api/code", json={"email": email, "purpose": purpose})
        assert result.status_code == 200, result.text
        return send.call_args.args[2]


class Accounts(unittest.TestCase):
    def setUp(self):
        url = urlparse(os.environ["DATABASE_URL"])
        if url.hostname not in ("127.0.0.1", "localhost") or not url.path.endswith("_test"):
            self.fail("Use a disposable local database ending in _test")
        self.client = TestClient(app, headers={"Origin": "http://localhost:3000", "X-BLIS": "1"})
        self.enterContext(self.client)
        self.data = dict(name="Demo", email=f"{uuid.uuid4()}@example.test", password=str(uuid.uuid4()))
        self.url = "/api/workspace/citizen"

    def signin(self, role="citizen"):
        if role == "citizen":
            self.assertEqual(self.client.post("/api/register", json={**self.data,
                "code": issue(self.client, self.data["email"], "citizen")}).status_code, 201)
        else:
            create_user(Register(**self.data), role)
        credentials = {k: self.data[k] for k in ("email", "password")}
        response = self.client.post("/api/login", json=credentials)
        self.assertEqual(response.json(), {"role": role})
        user = self.client.get("/api/me").json()
        self.client.headers["X-Account"] = user["id"]
        return user

    def test_register_and_storage(self):
        user = self.signin()
        self.assertNotIn("password_hash", user)
        self.assertEqual(self.client.post("/api/register", json={**self.data,
            "code": issue(self.client, self.data["email"], "citizen"), "email": self.data["email"].upper()}).status_code, 409)
        with connect() as db:
            row = db.execute("SELECT password_hash,digest FROM users JOIN sessions ON owner_id=id WHERE id=%s",
                             (user["id"],)).fetchone()
        self.assertTrue(row["password_hash"].startswith("$argon2id$"))
        self.assertEqual(row["digest"], digest(self.client.cookies[cookie]))

    def test_registration_validation(self):
        for fields in ({"role": "admin"}, {"name": " "}, {"email": "invalid"},
                       {"password": "short"}, {"password": " " * 14}):
            response = self.client.post("/api/register", json={**self.data, "code":"00000000", **fields})
            self.assertEqual(response.status_code, 422)
            self.assertNotIn(self.data["password"], response.text)

    def test_unauthenticated_and_origin(self):
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.assertEqual(self.client.post("/api/register", json=self.data,
                         headers={"Origin": "https://example.test"}).status_code, 403)
        self.assertEqual(self.client.post("/api/logout", headers={"X-BLIS": ""}).status_code, 403)

    def test_cookie_and_logout(self):
        self.signin()
        token = self.client.cookies[cookie]
        response = self.client.post("/api/logout")
        self.assertEqual(response.status_code, 200)
        self.client.cookies.set(cookie, token)
        self.assertEqual(self.client.get("/api/me").status_code, 401)

    def test_expired_session(self):
        self.signin()
        with connect() as db:
            db.execute("UPDATE sessions SET expires_at=now() WHERE digest=%s",
                       (digest(self.client.cookies[cookie]),))
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_roles(self):
        for role in ("admin", "advocate", "citizen"):
            self.data["email"] = f"{uuid.uuid4()}@example.test"
            self.signin(role)
            for path in ("admin", "advocate", "citizen"):
                response = self.client.get("/api/workspace/" + path)
                self.assertEqual(response.status_code, 200 if role == path else 403)
            res = self.client.post(f"/api/workspace/{role}/cases", json={"title": "Demo"})
            self.assertEqual(res.status_code, 403 if role == "admin" else 201)
            res = self.client.post(f"/api/workspace/{role}/messages", json={"question": "Hi"})
            self.assertEqual(res.status_code, 201 if role == "citizen" else 403)

    def test_isolation_and_clear(self):
        first = self.signin()
        self.client.post(self.url+"/cases", json={"title": "Demo"})
        self.client.post(self.url+"/drafts", json={"title": "Outline", "body": "Saved text"})
        self.client.post(self.url+"/messages", json={"question": "A sample question"})
        ref = {"act": "COI", "section":"21A", "revision":self.client.get(self.url).json()["researchRevision"]}
        self.assertEqual(self.client.put(self.url+"/reading-list", json=ref).status_code, 200)
        before = self.client.get(self.url).json()
        self.assertEqual(before["bookmarks"], [ref])
        self.assertEqual(len(before["activity"]), 2)
        self.assertEqual(before["questions"], ["A sample question"])
        old = self.client.cookies[cookie]
        self.client.cookies.clear()
        self.data["email"] = f"{uuid.uuid4()}@example.test"
        self.signin()
        self.assertEqual(self.client.get(self.url).json()["activity"], [])
        self.assertEqual(self.client.get(self.url).json()["questions"], [])
        self.assertEqual(self.client.get(self.url).json()["bookmarks"], [])
        self.assertEqual(self.client.request("DELETE",self.url+"/reading-list", json=ref).json()["bookmarks"], [])
        self.assertEqual(self.client.delete(self.url+"/history",
                         headers={"X-Account": first["id"]}).status_code, 409)
        self.assertEqual(self.client.delete(self.url+"/history").status_code, 200)
        self.client.cookies.clear()
        self.client.cookies.set(cookie, old)
        self.assertEqual(self.client.get(self.url).json(), before)

    def test_invalid_writes(self):
        self.signin()
        for path, data in [("drafts", {"title": "Demo", "body": ""}),
                           ("cases", {"title": "   "}), ("cases", {"title": "x"*101}),
                           ("cases", {"title": "Valid", "owner_id": str(uuid.uuid4())}),
                           ("messages", {"question": "x"*1501})]:
            self.assertEqual(self.client.post(self.url+"/"+path, json=data).status_code, 422)
        self.assertEqual(self.client.get(self.url).json()["activity"], [])

    def test_throttling(self):
        data = {"email": self.data["email"], "password": self.data["password"]}
        for _ in range(8):
            self.assertEqual(self.client.post("/api/login", json=data).status_code, 401)
        self.assertEqual(self.client.post("/api/login", json=data).status_code, 429)

    def test_cookie_flags(self):
        self.signin()
        c = next(c for c in self.client.cookies.jar if c.name == cookie)
        self.assertTrue(c.has_nonstandard_attr("HttpOnly"))
        self.assertEqual(c.get_nonstandard_attr("SameSite"), "lax")
        self.assertIn("no-store", self.client.get(self.url).headers["cache-control"])
