"""Exercise real API transactions. Only use a disposable development database."""
import os
import unittest
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from unittest.mock import patch

from fastapi.testclient import TestClient

import test_api
from main import Register, app, connect, create_user

PROFILE = dict(name="Demo Counsel", city="Pune", practice="Civil law", summary="Sample work")
SLOT = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%dT14:30")


class Portals(unittest.TestCase):
    setUp = test_api.Accounts.setUp

    def account(self, role):
        credentials = dict(email=str(uuid.uuid4()) + "@example.test", password=str(uuid.uuid4()))
        create_user(Register(name="Demo " + role, **credentials), role)
        client = self.enterContext(TestClient(app, base_url="http://testserver/api/workspace/" + role + "/",
                                                headers={"X-BLIS": "1", "Origin": "http://localhost:3000"}))
        client.credentials = credentials
        self.assertEqual(client.post("http://testserver/api/login", json=credentials).status_code, 200)
        client.uid = client.get("http://testserver/api/me").json()["id"]
        client.headers["X-Account"] = client.uid
        return client

    def send(self, client, path, code=200, method="POST", **data):
        response = client.request(method, path, json=data or None)
        self.assertEqual(response.status_code, code, (path, response.text[:180]))
        return response.json()

    def listing(self, approved=True):
        a = self.account("advocate")
        self.send(a, "profile", method="PUT", revision=1, **PROFILE)
        self.send(a, "listing", revision=2, active=True)
        if approved:
            self.send(self.account("admin"), "reviews/" + a.uid, revision=3, active=True)
        return a

    def ask(self, citizen, advocate, slot=None, subject="Sample consultation"):
        result = self.send(citizen, "requests/" + advocate.uid, revision=4, slot=slot, subject=subject)
        return str(result["requests"][0]["id"])

    def test_case_edit_delete_ownership_and_stale_tabs(self):
        for role in ("citizen", "advocate"):
            owner, other = self.account(role), self.account(role)
            item = self.send(owner, "cases", 201, title="Sample")
            path = "cases/" + str(item["id"])
            data = dict(title="Revised", status="On hold", body="Private notes",
                        hearing="2028-02-29", revision=1)
            self.send(other, path, 409, "PUT", **data)
            self.send(other, path + "?revision=1", 409, "DELETE")
            self.assertEqual(self.send(owner, path, 200, "PUT", **data)["revision"], 2)
            self.send(owner, path, 409, "PUT", **data)
            self.send(owner, path + "?revision=1", 409, "DELETE")
            self.send(owner, path + "?revision=2", method="DELETE")
            self.send(owner, path + "?revision=2", 409, "DELETE")

    def test_case_boundaries_and_invalid_dates(self):
        owner = self.account("citizen")
        item = self.send(owner, "cases", 201, title="x"*100)
        path = "cases/" + str(item["id"])
        data = dict(revision=1, title="Sample", status="Closed", body="x"*4000)
        for invalid in [dict(title=" "), dict(title="a\x00"), dict(hearing="2027-02-29"),
                        dict(hearing="tomorrow"), dict(status="Filed"), dict(body="x"*4001),
                        dict(revision=True), dict(revision=2**64), dict(owner_id=owner.uid)]:
            self.send(owner, path, 422, "PUT", **{**data, **invalid})
        self.send(owner, "cases/" + str(2**64), 422, "PUT", **data)
        self.send(owner, path, method="PUT", **data)
        draft = self.send(owner, "drafts", 201, title="Demo", body="draft")
        self.send(owner, "cases/" + str(draft["id"]), 409, "PUT", **data)

    def test_opt_in_rejection_and_profile_reapproval(self):
        a, c, admin = self.listing(False), self.account("citizen"), self.account("admin")
        review = "reviews/" + a.uid
        self.assertNotIn(a.uid, c.get("portal").text)
        self.send(admin, review, revision=3, active=False)
        self.send(a, "listing", revision=4, active=True)
        self.send(admin, review, 409, revision=3, active=True)
        self.send(admin, review, revision=5, active=True)
        self.assertIn(a.uid, c.get("portal").text)
        self.assertNotIn(a.credentials["email"], c.get("portal").text)
        self.send(a, "profile", method="PUT", revision=6, **PROFILE)
        self.assertNotIn(a.uid, c.get("portal").text)
        self.send(c, "requests/" + a.uid, 409, revision=6, subject="Old copy")
        self.send(admin, review, 409, revision=6, active=True)
        self.send(a, "listing", revision=7, active=True)
        self.send(a, "listing", revision=8, active=False)
        self.assertFalse(any(x["id"] == a.uid for x in admin.get("portal").json()["directory"]))

    def test_admin_only_operations_and_identity(self):
        citizen, a, admin = self.account("citizen"), self.account("advocate"), self.account("admin")
        for user in [citizen, a]:
            for path in ["reviews/" + a.uid, "accounts/" + citizen.uid, "catalogue/rti"]:
                self.send(user, path, 403, revision=1, active=False)
        self.send(citizen, "listing", 403, revision=1, active=True)
        self.send(admin, "accounts/" + admin.uid, 409, revision=1, active=False)
        self.send(admin, "requests/" + a.uid, 403, revision=1, subject="Demo")
        self.send(admin, "notes/1", 403, revision=1, notes="forbidden")
        self.send(admin, "decisions/1", 403, revision=1, status="Cancelled")
        self.send(a, "listing", 409, revision=1, active=True)
        citizen.headers["X-Account"] = a.uid
        self.assertEqual(citizen.get("portal").status_code, 409)
        self.assertEqual(citizen.get("http://testserver/api/me").json()["id"], citizen.uid)
        self.send(citizen, "requests/" + a.uid, 409, revision=1, subject="Demo")

    def test_suspend_revoke_restore_requires_fresh_login(self):
        admin, a, c = self.account("admin"), self.listing(), self.account("citizen")
        self.send(admin, "accounts/" + a.uid, revision=4, active=False)
        self.assertNotIn(a.uid, c.get("portal").text)
        self.assertEqual(a.get("portal").status_code, 401)
        login = "http://testserver/api/login"
        self.assertEqual(a.post(login, json=a.credentials).status_code, 401)
        self.send(admin, "accounts/" + a.uid, revision=5, active=True)
        self.assertEqual(a.get("portal").status_code, 401)
        self.assertEqual(a.post(login, json=a.credentials).status_code, 200)
        self.assertIn(a.uid, c.get("portal").text)

    def test_duplicate_request_invalid_slots_and_missing_listing(self):
        a, c = self.listing(), self.account("citizen")
        path = "requests/" + a.uid
        for slot in ["2000-01-01T00:00", "2030-02-30T14:00", "2030-01-01T14:15", "25:30", ""]:
            self.send(c, path, 422, revision=4, slot=slot, subject="Test")
        self.send(c, "requests/not-a-uuid", 422, revision=4, subject="Test")
        self.send(c, path, 422, revision=4, subject="    ")
        self.ask(c, a)
        self.send(c, path, 409, revision=4, subject=" sample consultation ")
        self.assertEqual(len(a.get("portal").json()["requests"]), 1)

    def test_reply_notes_visibility_and_closed_state(self):
        a, c = self.listing(), self.account("citizen")
        rid = self.ask(c, a, subject="Unique confidential topic")
        path = "decisions/" + rid
        self.send(c, path, 403, revision=1, status="Accepted", reply="forged")
        self.send(a, path, 422, revision=1, status="Accepted", reply="  ")
        self.send(a, path, 409, revision=1, status="Completed", reply="Too early")
        self.send(a, "notes/" + rid, 409, revision=1, notes="Too early")
        self.send(a, path, revision=1, status="Accepted", reply="Confirmed")
        self.send(a, "notes/" + rid, revision=2, notes="Confidential client note")
        self.send(c, "notes/" + rid, 403, revision=3, notes="forged")
        self.assertIn("Confirmed", c.get("portal").text)
        self.assertNotIn("Confidential client note", c.get("portal").text)
        self.assertNotIn("Unique confidential topic", self.account("admin").get("portal").text)
        self.assertIn("Confidential client note", a.get("portal").text)
        self.send(a, path, revision=3, status="Completed", reply="Closed")
        self.send(c, path, 409, revision=4, status="Cancelled")
        self.send(a, path, 409, revision=4, status="Accepted", reply="Reopen")

    def test_unassigned_accounts_and_cancellation(self):
        a, c = self.listing(), self.account("citizen")
        rid = self.ask(c, a, SLOT)
        path = "decisions/" + rid
        other = self.account("advocate")
        self.assertEqual(other.get("portal").json()["requests"], [])
        self.send(other, path, 404, revision=1, status="Accepted", reply="No")
        self.send(self.account("citizen"), path, 404, revision=1, status="Cancelled")
        self.send(c, path, revision=1, status="Cancelled")
        self.send(a, path, 409, revision=1, status="Accepted", reply="Too late")
        rid = self.ask(c, a, SLOT)
        self.send(a, "decisions/" + rid, revision=1, status="Declined", reply="Unavailable")
        self.assertEqual(c.get("portal").json()["requests"][0]["status"], "Declined")

    def test_concurrent_accept_and_slot_release(self):
        a = self.listing()
        clients = [self.account("citizen"), self.account("citizen")]
        paths = ["decisions/" + self.ask(c, a, SLOT) for c in clients]
        answer = dict(revision=1, status="Accepted", reply="Booked")
        with ThreadPoolExecutor(max_workers=2) as pool:
            codes = list(pool.map(lambda p: a.post(p, json=answer).status_code, paths))
        self.assertEqual(sorted(codes), [200, 409])
        i = codes.index(200)
        self.send(a, paths[i], 409, revision=2, status="Completed", reply="Early")
        self.send(clients[i], paths[i], status="Cancelled", revision=2)
        self.send(a, paths[1-i], **answer)

    def test_citizen_cannot_double_book(self):
        c, a, b = self.account("citizen"), self.listing(), self.listing()
        first, second = self.ask(c, a, SLOT), self.ask(c, b, SLOT)
        self.send(a, "decisions/" + first, revision=1, status="Accepted", reply="Ok")
        self.send(b, "decisions/" + second, 409, revision=1, status="Accepted", reply="Ok")
        self.send(c, "requests/" + b.uid, 409, revision=4, slot=SLOT, subject="Another")
        self.assertEqual(b.get("portal").json()["requests"][0]["status"], "Pending")

    def test_time_passed_before_acceptance(self):
        a, c = self.listing(), self.account("citizen")
        rid = self.ask(c, a, SLOT)
        with connect() as db:
            db.execute("UPDATE consultations SET slot=now()-interval '1 day' WHERE id=%s", (rid,))
        self.send(a, "decisions/" + rid, 409, revision=1, status="Accepted", reply="Late")
        self.send(a, "decisions/" + rid, revision=1, status="Declined", reply="Please reschedule")

    def test_catalogue_and_audit(self):
        admin, c = self.account("admin"), self.account("citizen")
        data = admin.get("portal").json()
        self.assertEqual(sum(r["sections"] for r in data["sources"]), 1747)
        self.assertEqual(sum(r.get("unit") == "judgment" for r in data["sources"]), 4)
        for item in [data["templates"][0], data["sources"][0]]:
            key, active, rev = item["key"], item["active"], item["revision"]
            result = self.send(admin, "catalogue/" + key, revision=rev, active=not active)
            self.assertEqual(result["events"][0]["target"], item["name"] if "sections" in item else key)
            try:
                if "sections" not in item:
                    self.assertEqual(key in [r["key"] for r in c.get("portal").json()["templates"]], not active)
                self.send(admin, "catalogue/" + key, 409, revision=rev, active=active)
            finally:
                self.send(admin, "catalogue/" + key, revision=rev+1, active=active)
        self.send(admin, "catalogue/missing", 404, revision=1, active=True)
        self.assertEqual(c.get("portal").json()["events"], [])

    def test_database_outage_then_recovery(self):
        c = self.account("citizen")
        with patch.dict(os.environ, DATABASE_URL="postgresql://invalid@127.0.0.1:1/blis_test"):
            self.assertEqual(self.send(c, "cases", 503, title="Uncommitted"),
                             {"detail": "Database unavailable. Please retry."})
        self.assertEqual(c.get("portal").status_code, 200)
        self.assertEqual(c.get("http://testserver/api/workspace/citizen").json()["activity"], [])

    def test_profile_validation_and_stale_review(self):
        a, c = self.account("advocate"), self.account("citizen")
        self.send(c, "profile", 403, "PUT", revision=1, **PROFILE)
        for bad in (dict(city=" "), dict(name="n"*81), dict(summary="x"*1001),
                    dict(practice="Invalid"), dict(listing="Approved")):
            self.send(a, "profile", 422, "PUT", revision=1, **{**PROFILE, **bad})
        self.send(a, "profile", method="PUT", revision=1, **PROFILE)
        self.send(a, "listing", revision=2, active=True)
        self.send(a, "profile", 409, "PUT", revision=2, **PROFILE)
        self.send(a, "profile", method="PUT", revision=3, **{**PROFILE, "name": "Changed"})
        self.send(self.account("admin"), "reviews/" + a.uid, 409, revision=3, active=True)
        self.assertNotIn(a.uid, c.get("portal").text)

    def test_hidden_account_and_request_limits(self):
        a, c, admin = self.listing(), self.account("citizen"), self.account("admin")
        rid = self.ask(c, a, subject="x"*100)
        self.send(a, "decisions/" + rid, 422, revision=1, status="Accepted", reply="y"*1001)
        self.send(admin, "accounts/" + c.uid, revision=1, active=False)
        self.send(a, "decisions/" + rid, 409, revision=1, status="Accepted", reply="Demo")
        self.send(admin, "accounts/" + c.uid, revision=2, active=True)
        self.send(a, "decisions/" + rid, revision=1, status="Accepted", reply="y"*1000)
        self.send(a, "notes/" + rid, 422, revision=2, notes="x"*2001)
        self.send(a, "notes/" + rid, revision=2, notes="x"*2000)
        self.send(a, "notes/" + rid, 409, revision=2, notes="stale")
        self.send(a, "notes/" + rid, revision=3, notes="")
        self.assertEqual(a.get("portal").json()["requests"][0]["notes"], "")

    def test_history_does_not_erase_shared_requests(self):
        a, c = self.listing(), self.account("citizen")
        rid = self.ask(c, a)
        self.send(c, "history", method="DELETE")
        self.send(a, "history", method="DELETE")
        for participant in [a, c]:
            rows = participant.get("portal").json()["requests"]
            self.assertEqual([x["id"] for x in rows], [int(rid)])
        self.send(a, "decisions/" + rid, revision=1, status="Accepted", reply="Confirmed")
        self.send(a, "decisions/" + rid, revision=2, status="Cancelled", reply="Reschedule")
        self.assertEqual(c.get("portal").json()["requests"][0]["reply"], "Reschedule")
