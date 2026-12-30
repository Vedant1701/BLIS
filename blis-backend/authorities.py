"""Offline, edition-bound lookups for alphanumeric provisions and selected judgments."""
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re

import semantic

ROOT = Path(__file__).with_name("corpus")
BLOBS = [(ROOT / name).read_text(encoding="utf8") for name in
         ("authorities.json", "locators.json", "readings.json")]
MANIFEST, LOCATORS, READINGS = map(json.loads, BLOBS)
VERSION = hashlib.sha256("".join(BLOBS).encode()).hexdigest()
CASES = {key: value for key, value in MANIFEST.items() if "pinpoint" in value}
RISK = {"124", "124A", "124B", "124C", "31C", "368", "370"}
LANG = {"English": 2, "Hindi": 3, "Marathi": 4}
CODES = "coi|lsa|rte|bnss|bns|bsa|rti|cpa"
ACT = re.compile(rf"\b({CODES})\b")
NUMBER = r"([1-9]\d{0,2}[a-z]{0,2})"
REF = rf"({CODES})\s*(?:(?:section|sec\.?|§)\s*)?{NUMBER}"
ALIASES = {
    "coi": ("constitution of india", "indian constitution", "constitution", "संविधान", "राज्यघटना"),
    "lsa": ("legal services authorities act", "lsaa", "विधिक सेवा प्राधिकरण अधिनियम"),
    "rte": ("right of children to free and compulsory education act", "right to education act",
            "rte act", "शिक्षण हक्क कायदा", "शिक्षा का अधिकार अधिनियम"),
}
QUESTIONS = {
    "COI:14": "Does the law protect every person equally against unequal treatment by the state?",
    "COI:16": "Do I have an equal chance to work for the government in a public post?",
    "COI:19": "Am I allowed to voice my opinion and speak freely online?",
    "COI:21": "How does the Constitution protect my private life and liberty?",
    "COI:21A": "Is schooling a fundamental right for children aged six to fourteen?",
    "COI:32": "Can I approach the Supreme Court to enforce my fundamental rights?",
    "COI:226": "What relief can the High Court give me through a writ petition?",
    "LSA:12": "I cannot pay an advocate or afford representation. Can I get a lawyer for free?",
    "LSA:19": "Can I settle a dispute out of court at a Lok Adalat?",
    "RTE:14": "The school wants proof of my child's age but we have no birth certificate.",
    "RTE:17": "A teacher beat my child in school as a punishment. Is this allowed?",
    "RTE:32": "Where can I complain if my child's right to elementary schooling is denied?",
}


def normalize(text):
    for code, names in ALIASES.items():
        for title in names:
            text = re.sub(r"(?<![a-z])" + title + r"(?![a-z])", code, text)
    text = re.sub(r"\b(the )?coi,? 1950\b", "coi", text)
    text = re.sub(r"\blsa,? 1987\b", "lsa", text)
    text = re.sub(r"\brte,? 2009\b", "rte", text)
    text = re.sub(r"(?<![a-z])(?:articles?|art\.?|अनुच्छेद)\s*(?=\d)", "coi ", text)
    text = re.sub(r"\b(coi|lsa|rte)(?=\d)", r"\1 ", text)
    text = re.sub(r"(\d)-(?=[a-z]\b)", r"\1", text)
    text = re.sub(r"\bcoi\s+(?:(?:का|के|की|मधील)\s+)?coi\b", "coi", text)
    text = re.sub(r"\s+(?:क्या है|समझाइए|म्हणजे काय|समजावून सांगा)$", "", text)
    return " ".join(text.split())


def verify_manifest():
    for act, rows in LOCATORS.items():
        if len(rows) != MANIFEST[act]["sections"] or not all(
            re.fullmatch(r"[1-9]\d{0,2}[A-Z]{0,2}", n) and page > 0 for n, (page, _) in rows.items()
        ):
            raise ValueError(f"Check the {act} locator file")
    for ref in [*READINGS, *QUESTIONS, *(r for case in CASES.values() for r in case["links"])]:
        act, num = ref.split(":")
        if num not in LOCATORS[act]:
            raise ValueError(f"Unknown reference {ref}")


verify_manifest()


def case_info(case):
    return {**{k: case[k] for k in ("title", "edition", "pinpoint", "docket", "note", "page")},
            "url": case["url"] + "#page=" + str(case["page"])}


def citation(act, number, language):
    page, _ = LOCATORS[act][number]
    meta = MANIFEST[act]
    key = f"{act}:{number}"
    guide = READINGS.get(key)
    fallback = {"English": "Open the linked PDF for the text and editorial notes.",
                "Hindi": "मूल पाठ और टिप्पणियों के लिए आधिकारिक पीडीएफ देखें।",
                "Marathi": "मूळ मजकूर व टीपा वाचण्यासाठी अधिकृत पीडीएफ पाहा."}
    source = {"act": act, "section": number, "title": meta["title"], "page": page,
              "edition": meta["edition"], "url": meta["url"] + f"#page={page}",
              "guide": guide[LANG[language]] if guide else fallback[language],
              "publisher": "Legislative Department" if act == "COI" else "India Code",
              "decisions": [case_info(c) for c in CASES.values() if key in c["links"]],
              "related": guide[-1].split() if guide else []}
    if guide:
        source["heading"] = guide[0]
    if act == "COI" and number in {"124A", "124B", "124C"}:
        source["caution"] = ("Historical text. The official edition notes that the Supreme Court struck down "
                             "the 99th Amendment on 16 October 2015. Check the footnote to Article 124A.")
    elif act == "COI" and number in RISK:
        source["caution"] = "Check judicial and amendment notes on the original pages before interpreting this entry."
    return source


def alias_matches(text, aliases):
    return [a for a in aliases.split("|") if re.search(r"(?<![a-z])" + re.escape(a) + r"(?![a-z])", text)]


def decision(text):
    return next((case for case in CASES.values() if alias_matches(text, case["alias"])), None)


def topic(text, act):
    candidates = []
    for key, guide in READINGS.items():
        if act and key.split(":")[0] != act:
            continue
        for alias in alias_matches(text, guide[1]):
            candidates.append((len(alias), key))
    if candidates:
        return max(candidates)[1]
    if not act:
        return None
    # Only offer a heading lookup for a single, unambiguous hit.
    words = set(re.findall("[a-z]{3,}", text)) - {
        "what", "are", "how", "the", "explain", "act", "tell", "about", "for", "and", "under", act.lower()}
    matches = [n for n, (_, terms) in LOCATORS[act].items() if words and words <= set(terms.split())]
    if len(matches) == 1:
        return act + ":" + matches[0]


@lru_cache(maxsize=1)
def vectors(index):
    # Derived solely from fixed, public examples. Never cache a person's question.
    return index.engine.encode(list(QUESTIONS.values()))


def semantic_topic(text, act, index):
    if not index or len(text.split()) < 4 or not re.search(
        r"\b(school|schooling|child|teacher|pay|lawyer|representation|afford|advocate|constitution|"
        r"coi|rights|writ|expression|freely|government|court|speak|birth certificate)\b", text
    ):
        return None
    with semantic.GATE:
        scores = vectors(index) @ index.engine.encode([text])[0]
    ranked = sorted(((float(score), key) for score, key in zip(scores, QUESTIONS)
                     if not act or key.startswith(act + ":")), reverse=True)
    if ranked and ranked[0][0] >= .64 and (len(ranked) == 1 or ranked[0][0] - ranked[1][0] >= .08):
        return ranked[0][1]


def next_ref(act, number, delta):
    numbers = list(LOCATORS[act])
    i = numbers.index(number) + delta
    return numbers[i] if 0 <= i < len(numbers) else None


def catalogue():
    return [{"key": key, "title": guide[0], "tags": guide[1],
             "cases": [c["title"] for c in CASES.values() if c["links"][0] == key]}
            for key, guide in READINGS.items()]
