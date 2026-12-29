"""Optional offline passage retrieval with identical model weights on either database path."""
import hashlib
import json
import os
import re
from functools import lru_cache
from threading import BoundedSemaphore

from encoder import Encoder, FORMAT, HOME

GATE = BoundedSemaphore(2)


@lru_cache(maxsize=1)
def load(source):
    path = HOME / "passages-v2.npz"
    if not path.exists() or os.getenv("BLIS_SEMANTIC", "1") == "0":
        return None
    return SearchIndex(path, source)


def pgvector(row):
    return "[" + ",".join(format(n, ".8g") for n in row) + "]"


class SearchIndex:
    def __init__(self, path, source):
        import numpy as np
        self.source = source
        with np.load(path, allow_pickle=False) as data:
            raw = data["docs"].tobytes()
            self.matrix = data["matrix"]
            self.revision = str(data["revision"])
            digest = hashlib.sha256(FORMAT.encode() + source.encode() + raw + self.matrix.tobytes()).hexdigest()
            if str(data["source"]) != source or str(data["format"]) != FORMAT or digest != self.revision:
                raise ValueError("Stale or damaged search index. Run prepare_search.py again.")
        self.docs = json.loads(raw)
        if self.matrix.shape != (len(self.docs), 384) or not np.isfinite(self.matrix).all():
            raise ValueError("Invalid search matrix")
        self.positions = {}
        self.chunks = {}
        for pos, (a, n, page, heading, body) in enumerate(self.docs):
            if body:
                self.positions.setdefault((a, n), pos)
                self.chunks.setdefault((a, n), []).append(pos)
        self.engine = Encoder(HOME)

    def seed(self, db, sections, vector_enabled):
        if set(self.positions) != set(sections) or any(
            sections[a, n][0] != page for a, n, page, _, _ in self.docs
        ):
            raise ValueError("Section references do not match the embedded passages")
        if not vector_enabled:
            return
        db.execute("""CREATE TABLE IF NOT EXISTS legal_passage_vectors(
            version text NOT NULL, position integer NOT NULL, act text NOT NULL,
            embedding public.vector(384) NOT NULL, PRIMARY KEY(version,position))""")
        count = db.execute("SELECT count(*) AS n FROM legal_passage_vectors WHERE version=%s",
                           (self.revision,)).fetchone()["n"]
        if count != len(self.docs):
            with db.cursor() as cur:
                cur.executemany("""INSERT INTO legal_passage_vectors VALUES (%s,%s,%s,%s::public.vector)
                                ON CONFLICT (version,position) DO UPDATE SET
                                embedding=excluded.embedding,act=excluded.act""",
                                ((self.revision, i, row[0], pgvector(self.matrix[i]))
                                 for i, row in enumerate(self.docs)))

    def rank(self, db, text, act, vector_enabled):
        import numpy as np
        with GATE:
            v = self.engine.encode([text])[0]
        if vector_enabled:
            rows = db.execute("""SELECT position,1-(embedding <=> %s::public.vector) AS score
                FROM legal_passage_vectors WHERE version=%s AND (%s::text IS NULL OR act=%s)
                ORDER BY score DESC,position LIMIT 48""",
                (pgvector(v), self.revision, act, act)).fetchall()
            candidates = [(r["position"], r["score"]) for r in rows]
        else:
            scores = np.einsum("ij,j->i", self.matrix, v)
            candidates = [(int(i), float(scores[i])) for i in np.argsort(-scores, kind="stable")
                          if not act or self.docs[i][0] == act][:48]
        hits = {}
        for i, score in candidates:
            if not 0 <= i < len(self.docs) or score is None:
                continue
            a, n, page, _, _ = self.docs[i]
            if act and a != act:
                continue
            hits.setdefault((a, n), (score, i))
        return hits

    def best_span(self, key, question, position):
        """Rerank bounded windows inside the cited section, then select a source sentence."""
        tokens = set(re.findall(r"[a-z]{4,}", question)) - {
            "does", "which", "from", "when", "where", "have", "that", "section", "what", "about"}
        if not tokens:
            return None
        with GATE:
            query = self.engine.encode([question])[0]
        def score(i):
            words = set(re.findall("[a-z]+", self.docs[i][4].lower()))
            return float(self.matrix[i] @ query) + .14 * len(words & tokens) / len(tokens)
        positions = sorted(self.chunks[key], key=score, reverse=True)[:3]
        if position in self.chunks[key] and position not in positions:
            positions.append(position)
        candidates = {}
        for i in positions:
            for sentence in re.split(r"(?<=[.;!?])\s+(?=[A-Z(])", self.docs[i][4]):
                if 35 <= len(sentence) <= 550 and sentence.endswith((".", ";", "!", "?")):
                    candidates.setdefault(sentence, i)
        if not candidates:
            return None
        texts = list(candidates)[:12]
        with GATE:
            similarity = self.engine.encode(texts) @ query
        best = int(similarity.argmax())
        span = texts[best]
        pos = candidates[span]
        if similarity[best] < .48 or span not in self.docs[pos][4]:
            return None
        return {**self.passage(key, pos), "highlight": span}

    def passage(self, key, position=None):
        pos = self.positions[key]
        if position is not None and tuple(self.docs[position][:2]) == key and self.docs[position][4]:
            pos = position
        _, _, _, heading, text = self.docs[pos]
        return {"heading": heading, "excerpt": text, "passage": int(pos)}


def combine(index, db, text, act, vector_enabled, lexical, terms, rows, focused):
    """Prefer unambiguous keyword matches. Expose semantic results as candidates only."""
    hits = index.rank(db, text, act, vector_enabled)
    keys = [(r["act"], r["section_no"]) for r in lexical]
    scores = {k: score for k, (score, _) in hits.items()}
    order = sorted(scores, key=lambda k: -scores[k])
    # A stray lexical hit (e.g. "book" in a travel question) must not imply relevance.
    if not focused and (not order or scores[order[0]] < .45):
        return [], hits, False
    if keys and (focused or len(text.split()) <= 4):
        return lexical, hits, False
    if not order or scores[order[0]] < 0.61:
        return lexical, hits, False
    first = order[0]
    if not keys and len(order) > 1 and scores[first] < .69 and scores[first] - scores[order[1]] < .035:
        return [], hits, False
    for i, k in enumerate(keys):
        scores[k] = scores.get(k, 0) + (0.035 / (i + 1))
    for k in order:
        if terms:
            scores[k] += 0.02 * len(rows[k][1] & terms) / len(terms)
    top = max(scores.values())
    selected = [k for k in sorted(scores, key=lambda k: -scores[k]) if scores[k] >= max(.60, top - .08)][:3]
    result = []
    for code, n in selected:
        item = db.execute("SELECT act, section_no, pdf_page FROM legal_sections "
                          "WHERE revision=%s AND act=%s AND section_no=%s",
                          (index.source, code, n)).fetchone()
        if item:
            result.append(item)
    return result, hits, True
