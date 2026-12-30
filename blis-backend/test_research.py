import unittest

import research
import main
import test_api


class Research(unittest.TestCase):
    setUp = test_api.Accounts.setUp
    signin = test_api.Accounts.signin

    def test_phase9_reading_guides(self):
        # Independent expected page numbers, including aliases and native numerals.
        cases = [
            ("How do I file a consumer complaint?", "CPA", 35, 21),
            ("Consumer complaint time limit", "CPA", 69, 30),
            ("Product liability", "CPA", 83, 33),
            ("Online shopping", "CPA", 94, 36),
            ("How do I file an RTI application?", "RTI", 6, 9),
            ("How long to respond to an RTI request?", "RTI", 7, 9),
            ("RTI exemptions", "RTI", 8, 10),
            ("Right to Information Act, 2005 appeal", "RTI", 19, 17),
            ("चोरी क्या है?", "BNS", 303, 88),
            ("भारतीय न्याय संहिता धारा ३१८", "BNS", 318, 95),
            ("अग्रिम जमानत", "BNSS", 482, 163),
            ("डिजिटल सबूत", "BSA", 63, 30),
            ("आरटीआई धारा ६", "RTI", 6, 9),
            ("सूचना का अधिकार अपील", "RTI", 19, 17),
            ("उपभोक्ता शिकायत कैसे करें?", "CPA", 35, 21),
            ("ऑनलाइन खरीदारी", "CPA", 94, 36),
            ("मानहानी", "BNS", 356, 108),
            ("एफआयआर कसा नोंदवावा?", "BNSS", 173, 69),
            ("अदखलपात्र गुन्हा", "BNSS", 174, 70),
            ("दुय्यम पुरावा", "BSA", 58, 28),
            ("माहितीचा अधिकार अर्ज", "RTI", 6, 9),
            ("आरटीआय उत्तर किती दिवस", "RTI", 7, 9),
            ("ग्राहक तक्रार कशी करावी?", "CPA", 35, 21),
            ("ग्राहक संरक्षण कायदा कलम ६९", "CPA", 69, 30),
        ]
        with main.connect() as db:
            for i, (q, code, number, page) in enumerate(cases):
                lang = ("English", "Hindi", "Marathi")[i // 8]
                with self.subTest(question=q):
                    result = research.search(db, q, lang)
                    self.assertTrue(result["sources"])
                    source = result["sources"][0]
                    self.assertEqual((source["act"], source["section"], source["page"]), (code, number, page))
                    self.assertEqual(result["language"], lang)
                    if lang != "English":
                        self.assertRegex(result["answer"], r"[\u0900-\u097f]")
                        self.assertIn(f"{code}:{number}", research.guidance.GUIDES)

    def test_explicit_context_and_comparison(self):
        self.signin()
        url = self.url + "/messages"
        scope = {"act": "RTI", "section": 7, "revision": research.REVISION}
        def ask(q, context=scope):
            response = self.client.post(url, json={"question": q, "context": context})
            self.assertEqual(response.status_code, 201)
            return response.json()
        for q, act, num in [("next section", "RTI", 8), ("Section 6", "RTI", 6),
                            ("previous section", "RTI", 6), ("appeal", "RTI", 19),
                            ("CPA 35", "CPA", 35)]:
            result = ask(q)
            self.assertEqual(result["context"], scope)
            top = result["sources"][0]
            self.assertEqual((top["act"], top["section"]), (act, num))
        self.assertFalse(ask("next section", {**scope, "revision": "0"*64})["sources"])
        self.assertFalse(ask("next section", {**scope, "section": 31})["sources"])
        self.assertFalse(ask("previous section", {**scope, "section": 1})["sources"])
        for extra in [{"language": "French"}, {"context": {**scope, "act": "IPC"}},
                      {"context": {**scope, "section": 0}}, {"context": {**scope, "url": "fake"}}]:
            self.assertEqual(self.client.post(url, json={"question": "6", **extra}).status_code, 422)
        result = ask("compare RTI 6 and CPA 35", None)
        self.assertEqual(result["mode"], "comparison")
        self.assertEqual([(s["act"], s["section"]) for s in result["sources"]], [("RTI", 6), ("CPA", 35)])
        self.assertEqual(self.client.get(self.url).json()["messages"][-1], result)

    def test_refuse_unsupported_or_incomplete_comparisons(self):
        with main.connect() as db:
            for q in ["RTI 6 vs RTI 6", "CPA 35 vs RTI 32", "RTI 6 vs", "compare RTI 6",
                      "धारा ६", "कलम ३५", "आरटीआय ३२", "संविधान ९९९", "मौसम",
                      "RTI 30 days", "CPA ₹100", "RTI ३० दिवस", "CPA 35(1)", "RTI 6 vs 7"]:
                self.assertFalse(research.search(db, q)["sources"], q)

    def test_source_check_reports_all_problems_without_updating(self):
        from io import BytesIO
        from unittest.mock import patch
        import prepare_search
        results = [OSError("offline")] + [BytesIO(b"changed") for _ in range(11)]
        with patch("prepare_search.urlopen", side_effect=results) as fetch, patch("builtins.print"):
            with self.assertRaisesRegex(SystemExit, "BNS, BNSS, BSA, RTI, CPA"):
                prepare_search.check_sources()
            self.assertEqual(fetch.call_count, 12)

    def test_phase10_locators_and_topic_links(self):
        import authorities
        with main.connect() as db:
            self.assertEqual(sum(map(len, authorities.LOCATORS.values())), 550)
            for code, entries in authorities.LOCATORS.items():
                for number, (page, _) in entries.items():
                    hit = research.search(db, f"{code} {number}")
                    self.assertEqual(hit["mode"], "section", (code, number))
                    self.assertEqual(hit["sources"][0]["url"], authorities.MANIFEST[code]["url"] + f"#page={page}")
            for key, row in authorities.READINGS.items():
                for linked in row[-1].split():
                    self.assertTrue(research.exists(*linked.split(":")), (key, linked))
                for language in ("Hindi", "Marathi"):
                    hit = research.search(db, key.replace(":", " "), language)
                    self.assertRegex(hit["answer"], r"[\u0900-\u097f]")

    def test_phase10_cases_and_cross_references(self):
        with main.connect() as db:
            for query, key, page in [
                ("Article 21A", "COI:21A", 42), ("Article 243-I", "COI:243I", 0),
                ("मुफ्त वकील", "LSA:12", 11), ("मोफत वकील", "LSA:12", 11),
                ("Constitution of India Article 39A", "COI:39A", 53), ("संविधान १४", "COI:14", 37),
                ("अनुच्छेद २१", "COI:21", 42), ("शिक्षणाचा अधिकार", "COI:21A", 42),
                ("LSA 22C", "LSA:22C", 16), ("school complaint", "RTE:32", 15),
                ("RTE 17", "RTE:17", 11), ("permanent lok adalat", "LSA:22B", 0)]:
                hit = research.search(db, query)
                self.assertTrue(hit["sources"], query)
                top = hit["sources"][0]
                self.assertEqual(f"{top['act']}:{top['section']}", key)
                if page:
                    self.assertEqual(top["page"], page)
            for query, page in [("Puttaswamy", 546), ("Anuradha Bhasin", 127),
                                ("2024 INSC 813", 35), ("Babita Puniya", 52)]:
                result = research.search(db, query)
                self.assertEqual(result["mode"], "judgment", query)
                case = result["sources"][0]["decisions"][0]
                self.assertTrue(case["url"].startswith("https://api.sci.gov.in/"))
                self.assertTrue(case["url"].endswith(f"#page={page}"))
                self.assertTrue(case["pinpoint"])
            for query in ["Article 21A vs RTE 3", "Article 22 vs BNSS 47", "COI 21 vs COI 21A"]:
                hit = research.search(db, query)
                self.assertEqual(hit["mode"], "comparison", query)
                self.assertEqual(len(hit["sources"]), 2)

    def test_phase10_context_and_abstention(self):
        with main.connect() as db:
            scope = main.Reference(act="COI", section="21", revision=research.CURRENT)
            for q, number in [("next article", "21A"), ("पुढील अनुच्छेद", "21A"),
                              ("previous article", "20"), ("explain this", "21")]:
                hit = research.search(db, q, "Marathi", scope)
                self.assertEqual(hit["sources"][0]["section"], number, q)
            self.assertEqual(research.search(db, "related judgments", context=scope)["mode"], "judgment")
            self.assertEqual(research.search(db, "compare with 21A", context=scope)["mode"], "comparison")
            for number in ("124A", "124B", "124C"):
                hit = research.search(db, f"Article {number}")
                self.assertIn("Historical text", hit["sources"][0]["caution"])
            old = scope.model_copy(update={"revision": "f"*64})
            self.assertFalse(research.search(db, "next article", context=old)["sources"])
            for q in ["Article 14(1)", "Article 21AB", "COI 31", "COI 238", "RTE 40", "Article 999",
                      "LSA 22Z", "Article 21 vs Article 21", "predict my case on Article 21",
                      "IPC 21", "US Constitution Article 1", "Case law on RTE 5", "Puttaswamy 9999",
                      "Article -14", "Article 14 and 15", "unknown supreme court judgment"]:
                self.assertFalse(research.search(db, q)["sources"], q)

    @unittest.skipUnless(research.semantic.load(research.REVISION), "Install optional MiniLM model")
    def test_phase10_semantic_questions(self):
        with main.connect() as db:
            for q, key in [("How do I pay for a lawyer if I have no money?", "LSA:12"),
                           ("A teacher hit my daughter at school. Is that allowed?", "RTE:17")]:
                result = research.search(db, q)
                self.assertEqual(result["mode"], "semantic", q)
                source = result["sources"][0]
                self.assertEqual(f"{source['act']}:{source['section']}", key)
                self.assertNotIn("passage_revision", result)

    def test_reading_list_permissions_and_privacy(self):
        url = self.url + "/reading-list"
        ref = {"act": "COI", "section": "21A", "revision": research.CURRENT}
        self.assertEqual(self.client.put(url, json=ref).status_code, 401)
        self.signin()
        for _ in range(2):
            self.assertEqual(self.client.put(url, json=ref).json()["bookmarks"], [ref])
        self.assertEqual(self.client.put(url, json={**ref, "text":"private"}).status_code, 422)
        self.assertEqual(self.client.put(url, json={**ref, "section":"31"}).status_code, 409)
        self.assertEqual(self.client.put(url, json={**ref, "revision":"0"*64}).status_code, 409)
        self.client.delete(self.url + "/messages")
        self.assertEqual(self.client.get(self.url).json()["bookmarks"], [ref])
        self.assertEqual(self.client.put("/api/workspace/advocate/reading-list", json=ref).status_code, 403)
        self.client.delete(self.url + "/history")
        self.assertEqual(self.client.get(self.url).json()["bookmarks"], [])

    def test_advocate_saves_only_chosen_citation(self):
        self.signin("advocate")
        url = "/api/workspace/advocate"
        query = self.client.post(url+"/search", json={"question":"private life"}).json()
        ref = {"act":"COI", "section":"21", "revision":query["revision"]}
        self.assertEqual(self.client.put(url+"/reading-list", json=ref).json()["bookmarks"], [ref])
        data = self.client.get(url).json()
        self.assertEqual(data["messages"], [])
        self.assertEqual(data["bookmarks"], [ref])
        self.assertEqual(self.client.request("DELETE", url+"/reading-list", json=ref).json()["bookmarks"], [])

    def test_index(self):
        main.initialize()
        with main.connect() as db:
            count = db.execute("SELECT count(*) AS n FROM legal_sections WHERE revision=%s",
                               (research.REVISION,)).fetchone()["n"]
            self.assertEqual(count, 1197)
            for act, end in [("BNS",358),("BSA",170),("BNSS",531),("RTI",31),("CPA",107)]:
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

    @unittest.skipUnless(research.semantic.load(research.REVISION), "Run prepare_search.py for MiniLM")
    def test_semantic_queries(self):
        index = research.semantic.load(research.REVISION)
        with main.connect() as db:
            matched = 0
            for q, code, number in [
                ("Someone took my bicycle without my permission", "BNS", 303),
                ("Can I speak to an attorney while being questioned by police?", "BNSS", 38),
                ("Who has to establish the facts in court?", "BSA", 104),
                ("A person grabbed my handbag and ran away", "BNS", 304),
                ("What happens if a witness cannot speak?", "BSA", 125),
                ("Can text messages be used in court?", "BSA", 63),
                ("Someone tricked me into sending money", "BNS", 318),
                ("My friend has been detained, should the police inform the family?", "BNSS", 48),
            ]:
                with self.subTest(question=q):
                    result = research.search(db, q)
                    self.assertEqual(result["mode"], "semantic")
                    top = result["sources"][0]
                    self.assertEqual((top["act"], top["section"]), (code, number))
                    self.assertEqual(index.docs[top["passage"]][4], top["excerpt"])
                    self.assertEqual(index.revision, result["passage_revision"])
                    if "highlight" in top:
                        matched += 1
                        self.assertIn(top["highlight"], top["excerpt"])
                        self.assertEqual(index.docs[top["passage"]][:2], [code, number])
            self.assertGreater(matched, 0)
            for q in ["How to book train tickets?", "Can I get a divorce?", "weather tomorrow",
                      "IPC 420", "Section 63", "BNS and BSA 63"]:
                self.assertEqual(research.search(db, q)["mode"], "unmatched", q)
            scoped = research.search(db, "BSA confession to police")
            self.assertTrue(scoped["sources"])
            self.assertTrue(all(s["act"] == "BSA" for s in scoped["sources"]))

    @unittest.skipUnless(research.semantic.load(research.REVISION), "Run prepare_search.py for MiniLM")
    def test_stale_index_and_corrupt_download(self):
        from encoder import HOME, verify
        from semantic import SearchIndex
        with self.assertRaises(ValueError):
            SearchIndex(HOME / "passages-v2.npz", "another-revision")
        with self.assertRaises(ValueError):
            verify(b"unexpected edition", research.SOURCES["BNS"]["sha256"])

    def test_followup_permissions(self):
        endpoint = self.url + "/evidence"
        body = {"question": "What is theft?", "act": "BNS", "section": 303, "revision": "a" * 64}
        self.assertEqual(self.client.post(endpoint, json=body).status_code, 401)
        self.signin()
        self.assertEqual(self.client.post(endpoint, json={**body, "excerpt":"untrusted"}).status_code, 422)
        self.assertIn(self.client.post(endpoint, json=body).status_code, [409, 503])
        self.assertEqual(self.client.post("/api/workspace/advocate/evidence", json=body).status_code, 403)

    @unittest.skipUnless(main.evidence.enabled() and research.semantic.load(research.REVISION),
                         "Run the optional evidence model setup")
    def test_evidence_from_real_model(self):
        self.signin()
        index = research.semantic.load(research.REVISION)
        body = {"question": "What is theft?", "act": "BNS", "section": 303,
                "revision": index.revision}
        endpoint = self.url + "/evidence"
        result = self.client.post(endpoint, json=body).json()["result"]
        self.assertEqual(result["page"], 88)
        doc = index.docs[result["passage"]]
        self.assertEqual(doc[:2], ["BNS",303])
        self.assertIn(result["excerpt"], doc[4])
        unrelated = {**body, "question": "What is the weather tomorrow?"}
        self.assertIsNone(self.client.post(endpoint, json=unrelated).json()["result"])
        self.assertEqual(self.client.get(self.url).json()["messages"], [])
