import unittest

import research
import main
import test_api


class Research(unittest.TestCase):
    setUp = test_api.Accounts.setUp
    signin = test_api.Accounts.signin

    def test_index(self):
        main.initialize()
        with main.connect() as db:
            count = db.execute("SELECT count(*) AS n FROM legal_sections WHERE revision=%s",
                               (research.REVISION,)).fetchone()["n"]
            self.assertEqual(count, 1059)
            for act, end in [("BNS",358),("BSA",170),("BNSS",531)]:
                for n in [1,end]:
                    row = research.search(db,f"{act} {n}")["sources"][0]
                    self.assertEqual((row["act"],row["section"]), (act,n))

    def test_exact_topics_and_refusals(self):
        with main.connect() as db:
            for q,code,n,page in [
                ("What is theft?", "BNS",303,88),("BNS Section 304","BNS",304,89),
                ("Where can I file an FIR?", "BNSS",173,69),
                ("Section 173 of BNSS","BNSS",173,69),
                ("Which section covers theft?","BNS",303,88),
                ("BNS303","BNS",303,88),
                ("Bharatiya Sakshya Adhiniyam, 2023 section 63","BSA",63,30),
                ("electronic evidence","BSA",63,30),("anticipatory bail","BNSS",482,163),
                ("burden of proof","BSA",104,38),("BSA §63","BSA",63,30),
                ("What is snatching?", "BNS",304,89)]:
                with self.subTest(q=q):
                    result=research.search(db,q)
                    top=result["sources"][0]
                    self.assertEqual((top["act"],top["section"],top["page"]),(code,n,page))
                    self.assertTrue(top["url"].endswith(f"#page={page}"))
            for q in ["IPC 303","section 63","BSA 303","BNS 0","BNS -1","BNS 303(1)","BNS xyz1","BNS 303(2)","BSA 63 and BNS 303",
                      "Where can I read a statute?", "weather tomorrow", "BNS 303A"]:
                self.assertFalse(research.search(db,q)["sources"],q)

    def test_all_section_locators(self):
        with main.connect() as db:
            for (code, number), (page, _) in research.ROWS.items():
                reply = research.search(db, f"{code} {number}")
                self.assertEqual(reply["mode"], "section")
                self.assertEqual(len(reply["sources"]), 1)
                self.assertEqual(reply["sources"][0]["url"],
                                 research.SOURCES[code]["url"] + f"#page={page}")

    def test_citation_integrity(self):
        with main.connect() as db:
            db.execute("UPDATE legal_sections SET pdf_page=1 WHERE act='BNS' AND section_no=303")
            result=research.search(db,"BNS 303")
            db.rollback()
            self.assertFalse(result["sources"])

    def test_saved_response_and_legacy_question(self):
        user=self.signin()
        with main.connect() as db:
            db.execute("INSERT INTO messages (owner_id, question) VALUES (%s,'Legacy')",(user["id"],))
        response=self.client.post(self.url+"/messages",json={"question":"BNS 303"})
        self.assertEqual(response.status_code,201)
        history=self.client.get(self.url).json()["messages"]
        self.assertFalse(history[0]["sources"])
        self.assertEqual(history[1],response.json())
        self.assertEqual(history[1]["sources"][0]["page"],88)

    def test_advocate_lookup_without_writing_history(self):
        endpoint="/api/workspace/advocate/search"
        data={"question":"BSA 63"}
        self.assertEqual(self.client.post(endpoint,json=data).status_code,401)
        self.signin("advocate")
        self.assertEqual(self.client.post(endpoint,json=data).json()["mode"],"section")
        self.assertEqual(self.client.post(self.url+"/search",json=data).status_code,403)
        self.assertEqual(self.client.get("/api/workspace/advocate").json()["messages"],[])
