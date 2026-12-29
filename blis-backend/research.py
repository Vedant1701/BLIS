"""Section lookup and local lexical retrieval. No user queries leave the API."""
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

import semantic
import guidance

ROOT = Path(__file__).with_name("corpus")
FILES = [(ROOT / name).read_text(encoding="utf8").encode("utf8") for name in ("sources.json", "index.json", "notes.json")]
SOURCES, INDEX, NOTES = map(json.loads, FILES)
REVISION = hashlib.sha256(b"lexical-v1" + b"".join(FILES)).hexdigest()
ROWS = {}
for act, source in SOURCES.items():
    entries = INDEX[act]
    if [row[0] for row in entries] != list(range(1, source["sections"]+1)):
        raise ValueError(f"Incomplete index for {act}")
    for number, page, terms in entries:
        extra, _ = NOTES.get(f"{act}:{number}", ("", ""))
        ROWS[act, number] = (page, set((terms+" "+extra).split()))
FREQ = Counter(t for _, words in ROWS.values() for t in words)
VOCAB = sorted(FREQ)
IDF = {w: math.log((1+len(ROWS))/(1+n))+1 for w,n in FREQ.items()}
SKIP = set("what when why who how was can does please explain which about legal law laws section sections code where find read tell indian india act case more information under rights right provided applicable provision meaning mean give have has document before after police criminal punishment will need make would could please general first help find".split())


def vector(words):
    return "[" + ",".join(str(round(IDF[w], 5)) if w in words else "0" for w in VOCAB) + "]"


def vector_available(db):
    return db.execute("SELECT EXISTS (SELECT FROM pg_extension WHERE extname='vector' "
                      "AND extnamespace='public'::regnamespace) AS enabled").fetchone()["enabled"]


def seed(db):
    # The caller holds the same transaction lock as schema creation.
    count = db.execute("SELECT count(*) AS n FROM legal_sections WHERE revision=%s",
                       (REVISION,)).fetchone()["n"]
    if count != len(ROWS):
        with db.cursor() as cur:
            cur.executemany(
                """INSERT INTO legal_sections VALUES (%s,%s,%s,%s,to_tsvector('english',%s))
                ON CONFLICT (revision,act,section_no) DO UPDATE SET
                pdf_page=excluded.pdf_page, keywords=excluded.keywords""",
                [(REVISION,a,n,p," ".join(sorted(words))) for (a,n),(p,words) in ROWS.items()])
    if vector_available(db):
        db.execute("""CREATE TABLE IF NOT EXISTS legal_vectors(
            revision text, act text, section_no integer, embedding public.vector NOT NULL,
            PRIMARY KEY(revision,act,section_no),
            FOREIGN KEY(revision,act,section_no) REFERENCES legal_sections ON DELETE CASCADE)""")
        if db.execute("SELECT count(*) AS n FROM legal_vectors WHERE revision=%s",
                      (REVISION,)).fetchone()["n"] != len(ROWS):
            with db.cursor() as cur:
                cur.executemany("INSERT INTO legal_vectors VALUES (%s,%s,%s,%s::public.vector) "
                                "ON CONFLICT DO NOTHING",
                                ((REVISION,a,n,vector(words)) for (a,n),(_,words) in ROWS.items()))

    index = semantic.load(REVISION)
    if index:
        index.seed(db, ROWS, vector_available(db))


def no_match(reason):
    return {"answer": reason, "sources": [], "mode": "unmatched"}


def search(db, question, language="English", context=None):
    text = guidance.normalize(question, SOURCES).strip()
    if context:
        previous = (context.act, context.section)
        if context.revision != REVISION or previous not in ROWS:
            return no_match("The source edition changed. Search again before continuing.")
        if not re.search(r"\b(bnss|bns|bsa|rti|cpa)\b", text):
            steps = {"next section": 1, "previous section": -1, "this section": 0,
                     "पुढील कलम": 1, "अगली धारा": 1, "मागील कलम": -1, "पिछली धारा": -1}
            raw = question.strip(" ?.").lower()
            text = (f"{context.act.lower()} {context.section + steps[raw]}" if raw in steps
                    else context.act.lower() + " " + text)
    # A date, amount or duration alone cannot identify a section.
    if re.search(r"\d+\s*(?:days?|months?|years?|hours?|rupees?|दिन|दिवस|साल|वर्ष|तास|रुपये)|[₹$]\s*\d", text):
        return no_match("Give the topic without personal amounts or dates, or specify a section.")
    comparison = re.fullmatch(
        r"(?:compare )?(bnss|bns|bsa|rti|cpa)\s*§?\s*(\d{1,3})\s+(?:vs\.?|and|और|आणि)\s+"
        r"(bnss|bns|bsa|rti|cpa)\s*§?\s*(\d{1,3})[?.]?", text)
    if comparison and (text.startswith("compare ") or " vs" in text):
        a, n, b, m = comparison.groups()
        first, second = _find(db, f"{a} {n}"), _find(db, f"{b} {m}")
        if not first["sources"] or not second["sources"] or (a, int(n)) == (b, int(m)):
            return no_match("Use two distinct indexed sections, for example RTI 6 vs RTI 7.")
        result = {**first, "sources": first["sources"] + second["sources"], "mode": "comparison"}
    elif re.search(r"\b(compare|vs)\b", text):
        return no_match("Compare two complete references, for example RTI 6 vs RTI 7.")
    else:
        result = _find(db, text)
    result["language"] = language
    if context:
        result["context"] = context.model_dump()
    if not result["sources"]:
        if language != "English":
            result["answer"] = ("स्पष्ट संदर्भ नहीं मिला। एक अधिनियम और धारा लिखें, जैसे RTI 6।"
                                if language == "Hindi" else
                                "स्पष्ट संदर्भ सापडला नाही. एक कायदा व कलम लिहा, उदा. RTI 6.")
        return result
    for src in result["sources"]:
        key = f"{src['act']}:{src['section']}"
        local = guidance.wording(key, language)
        note = NOTES.get(key)
        src["guide"] = local or (note[1] if note else src.get("heading") or
                                 f"Read the full section on PDF page {src['page']}.")
    if result["mode"] == "comparison":
        result["answer"] = {"Hindi":"दोनों धाराओं के स्रोत", "Marathi":"दोन्ही कलमांचे स्रोत"}.get(
            language, "Compare these sections in their original context.")
    elif language != "English":
        result["answer"] = result["sources"][0]["guide"]
    return result


def _find(db, text):
    index = semantic.load(REVISION)
    hits = {}
    acts = {a.upper() for a in re.findall(r"\b(?:bnss|bns|bsa|rti|cpa)\b", text)}
    if re.search(r"\b(ipc|crpc|iea|indian penal code|indian evidence act|constitution|pocso|it act|ndps|"
                 r"divorce|copyright|tax|weather|tickets|passport)\b|संविधान|आईपीसी|तलाक|घटस्फोट", text):
        return no_match("This index covers BNS, BNSS, BSA, RTI and CPA only. Try a supported Act.")
    if len(acts) > 1:
        return no_match("Please ask about one Act at a time.")
    act = next(iter(acts), None)
    numbers = re.findall(r"(?<!\w)\d+(?!\w)", text)
    if re.search(r"\d+[a-z]|\d+\s*\(|(?:^|\s)-\d|[a-z]\d", text):
        return no_match("Only whole sections are indexed. Try an Act and section number, such as BNS 303.")
    topic = guidance.topic(text, act) if not numbers else None
    if topic:
        code, number = topic
        results = db.execute("SELECT act,section_no,pdf_page FROM legal_sections WHERE revision=%s "
                             "AND act=%s AND section_no=%s", (REVISION,code,number)).fetchall()
        mode = "keywords"
    elif not numbers and re.search(r"[\u0900-\u097f]", text):
        return no_match("No clear topic match. Try a supported Act and section number.")
    elif numbers or "§" in text or text.strip() in {"section", "sec"}:
        if not act or len(numbers) != 1 or len(numbers[0]) > 3:
            return no_match("Specify one Act and one section number, for example BNSS 173.")
        number = int(numbers[0])
        if (act,number) not in ROWS:
            return no_match(f"No section {number} in this {act} edition. Check the Act and number.")
        results = db.execute("SELECT act,section_no,pdf_page FROM legal_sections WHERE revision=%s "
                             "AND act=%s AND section_no=%s", (REVISION,act,number)).fetchall()
        mode = "section"
    else:
        text = re.sub(r"non[- ]cognizable", "noncognizable", text)
        text = re.sub(r"\b(?:f\.i\.r\.?|e[- ]fir)\b", "fir", text)
        terms = set(re.findall("[a-z]{3,}", text)) - SKIP
        terms -= {a.lower() for a in SOURCES}
        terms = {w for w in terms if w in FREQ}
        if (not terms and not index) or len(terms) > 12:
            return no_match("No clear match. Try a specific topic such as theft, anticipatory bail or electronic evidence.")
        use_vectors = vector_available(db) and db.execute(
            "SELECT to_regclass('legal_vectors') AS v").fetchone()["v"] is not None
        join, score = "", "0"
        params = [" | ".join(sorted(terms))]
        if use_vectors:
            join = "LEFT JOIN legal_vectors v USING (revision, act, section_no)"
            score = "coalesce(1 - (v.embedding <=> %s::public.vector),0)"
            params.append(vector(terms))
        params.extend([REVISION, act, act])
        # Only fixed SQL fragments are interpolated. User terms are bound parameters.
        candidates = [] if not terms else db.execute(f"""
            WITH query AS (SELECT to_tsquery('english',%s) AS q)
            SELECT act,section_no,pdf_page,ts_rank(keywords,q) AS rank,{score} AS similarity
            FROM legal_sections {join} CROSS JOIN query
            WHERE revision=%s AND (%s::text IS NULL OR act=%s) AND keywords @@ q
            ORDER BY rank DESC,act,section_no""", params).fetchall()
        def relevance(row):
            words = ROWS[row["act"],row["section_no"]][1]
            shared = terms & words
            overlap = sum(IDF[w] for w in shared) / sum(IDF[w] for w in terms)
            if overlap < 0.60:
                return 0
            note = NOTES.get(f"{row['act']}:{row['section_no']}")
            focus = 0.35 if note and terms <= set(note[0].split()) else 0
            return overlap + focus + row["rank"] + 0.2*row["similarity"]
        candidates.sort(key=relevance, reverse=True)
        results = [r for r in candidates if relevance(r) >= 0.65][:3]
        mode = "hybrid" if use_vectors else "keywords"
        if index:
            focused = any(terms <= set(note[0].split()) for note in NOTES.values()) if terms else False
            results, hits, used = semantic.combine(
                index, db, text, act, use_vectors, results, terms, ROWS, focused)
            if used:
                mode = "semantic"
    sources = []
    for r in results:
        code, num, page = r["act"], r["section_no"], r["pdf_page"]
        if (code,num) not in ROWS or ROWS[code,num][0] != page:
            return no_match("The citation failed the index check. Please consult India Code directly.")
        metadata = SOURCES[code]
        sources.append({"act":code, "section":num, "page":page, "title":metadata["title"],
                        "edition":metadata["edition"], "url":metadata["url"]+f"#page={page}"})
        if index:
            pos = hits.get((code, num), (None, None))[1]
            sources[-1].update(index.passage((code, num), pos))
            if mode != "section":
                highlight = index.best_span((code, num), text, pos)
                if highlight:
                    sources[-1].update(highlight)
    if not sources:
        return no_match("No reliable section match. Try one Act and number, such as BSA 63.")
    first = sources[0]
    key = f"{first['act']}:{first['section']}"
    note = NOTES.get(key)
    lead = f"{first['act']} §{first['section']}"
    answer = (f"{lead} — {note[1]}" if note else
              f"Open {lead} on page {first['page']} of the official PDF. This index has no plain-language note for that section.")
    if index and not note:
        answer = f"{lead} · {first['heading']}. Open the source to read the complete section."
    if mode == "semantic":
        answer = "Possible topic match. " + answer
    return {"answer":answer,"sources":sources,"mode":mode,"revision":REVISION,
            **({"passage_revision": index.revision} if index else {})}
