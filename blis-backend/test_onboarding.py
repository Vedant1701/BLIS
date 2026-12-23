"""Phase 8 registration, staff decisions, email checks and session recovery."""
import os
import unittest
import uuid
from unittest.mock import patch

import test_api
from main import connect, cookie

class Onboarding(unittest.TestCase):
    setUp = test_api.Accounts.setUp
    signin = test_api.Accounts.signin

    def post(self, route, status=200, **fields):
        response = self.client.post("/api/"+route, json=fields)
        self.assertEqual(response.status_code, status, response.text)
        return response.json()

    def code(self, purpose="citizen"):
        return test_api.issue(self.client, self.data["email"], purpose)

    def test_code_required_and_purpose_bound(self):
        self.post("register", 422, **self.data)
        code = self.code("advocate")
        self.post("register", 400, **self.data, code=code)
        self.post("register", 422, **self.data, code=code, role="admin")
        self.post("apply", 422, **self.data, code=code, enrollment=" ", city="Pune", practice="Civil law")
        self.post("code", 422, purpose="admin", email=self.data["email"])

    def test_expired_and_replaced(self):
        old = self.code()
        code = self.code()
        self.post("register", 400, **self.data, code=old)
        with connect() as db:
            db.execute("UPDATE email_challenges SET expires_at=now() WHERE email=%s", (self.data["email"],))
        self.post("register", 400, **self.data, code=code)

    def test_attempts_and_send_limit(self):
        code = self.code()
        for _ in range(5):
            self.post("register", 400, **self.data, code="00000001" if code=="00000000" else "00000000")
        self.post("register", 400, **self.data, code=code)
        self.code()
        self.code()
        self.post("code", 429, email=self.data["email"], purpose="citizen")

    def test_recovery_and_session_revocation(self):
        self.signin()
        old = self.client.cookies[cookie]
        code = self.code("reset")
        new = dict(email=self.data["email"], password=str(uuid.uuid4()))
        self.post("reset", **new, code=code)
        self.post("reset", 400, **new, code=code)
        self.assertEqual(self.client.get("/api/me").status_code, 401)
        self.post("login", 401, email=new["email"], password=self.data["password"])
        self.post("login", **new)
        self.assertNotEqual(old, self.client.cookies[cookie])

    def test_application_review_and_reapply(self):
        applicant = dict(self.data)
        def apply():
            self.post("apply", 201, **applicant, enrollment="TEST/123", city="Pune",
                      practice="Civil law", code=test_api.issue(self.client, applicant["email"], "advocate"))
        apply()
        login = dict(email=applicant["email"], password=applicant["password"])
        self.post("login", 403, **login)
        self.assertEqual(self.client.get("/api/me").status_code, 401)
        self.data["email"] = str(uuid.uuid4()) + "@example.test"
        self.signin("admin")
        portal = self.client.get("/api/workspace/admin/portal").json()
        row = next(a for a in portal["applications"] if a["email"]==applicant["email"])
        self.assertEqual(row["enrollment"], "TEST/123")
        path = "workspace/admin/applications/"+row["id"]
        self.post(path, active=False, revision=1)
        self.post("login", 403, **login)
        apply()
        self.post(path, 409, active=True, revision=1)
        result = self.post(path, active=True, revision=3)
        self.assertNotIn(row["id"], [r["id"] for r in result["directory"]])
        self.post(path, 409, active=True, revision=3)
        self.post("login", 403, **login, portal="admin")
        self.post("login", **login, portal="advocate")
        self.client.headers["X-Account"] = row["id"]
        self.post(path.replace("admin", "advocate"), 403, active=True, revision=4)
        self.assertNotIn("applications", self.client.get("/api/workspace/advocate/portal").json())

    def test_legacy_verification_and_identity(self):
        self.assertFalse(self.signin("advocate")["email_verified"])
        self.post("workspace/advocate/verify", code=self.code("verify"))
        self.assertTrue(self.client.get("/api/me").json()["email_verified"])
        url = "/api/workspace/advocate/identity"
        self.assertEqual(self.client.put(url, json={"name":"New", "role":"admin"}).status_code, 422)
        self.assertEqual(self.client.put(url, json={"name":"New"}).status_code, 200)
        self.assertEqual(self.client.get("/api/me").json()["name"], "New")

    def test_console_is_explicit_and_limited_to_fictional_accounts(self):
        with patch.dict(os.environ, BLIS_MAIL_MODE="console", COOKIE_SECURE="0"), patch("builtins.print") as log:
            self.post("code", 422, purpose="citizen", email="name@example.org")
            self.assertEqual(self.post("code", purpose="citizen", email=self.data["email"]), {"demo": True})
            code = log.call_args.args[0].split(" | ")[-1]
            self.post("register", 201, **self.data, code=code)
            self.post("register", 400, **self.data, code=code)
            os.environ["COOKIE_SECURE"] = "1"
            self.post("code", 503, purpose="reset", email=self.data["email"])

    def test_mail_transport(self):
        with patch.dict(os.environ, BLIS_MAIL_MODE="smtp", SMTP_HOST="mail.example.test",
                        SMTP_USER="demo", SMTP_PASSWORD="test", SMTP_FROM="demo@example.test"), \
             patch("mail_codes.smtplib.SMTP") as smtp:
            session = smtp.return_value.__enter__.return_value
            result = self.post("code", email=self.data["email"], purpose="citizen")
            self.assertEqual(result, {"demo":False})
            session.starttls.assert_called_once()
            session.login.assert_called_once()
            session.send_message.assert_called_once()
            session.send_message.side_effect = OSError("unreachable")
            self.post("code", 503, email=self.data["email"], purpose="citizen")
            with connect() as db:
                row = db.execute("SELECT issued FROM email_challenges WHERE email=%s",
                                 (self.data["email"],)).fetchone()
                self.assertEqual(row["issued"], 1)
