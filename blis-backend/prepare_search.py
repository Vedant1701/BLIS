"""One-time, explicit download and local indexing of versioned public material."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tempfile
from urllib.request import urlopen

from encoder import ASSETS, Encoder, FORMAT, HOME, MODEL, VERSION, verify
import research
import authorities


def fetch(destination, urls, digest):
    if destination.is_file():
        return verify(destination.read_bytes(), digest)
    for url in urls:
        try:
            with urlopen(url, timeout=100) as response:
                data = verify(response.read(32 * 1024 * 1024), digest)
        except OSError:
            if url != urls[-1]:
                continue
            raise
        with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as f:
            f.write(data)
        Path(f.name).replace(destination)
        return data


def extract(act, data):
    """Locate only numbered sections on the previously checked pages. Exclude schedules."""
    import pypdfium2 as pdf
    rows = research.INDEX[act]
    last = rows[-1][1] + int(act == 'BNS')
    pages = {}
    with pdf.PdfDocument(verify(data, research.SOURCES[act]['sha256'])) as doc:
        for num in range(rows[0][1], last + 1):
            page = doc[num - 1]
            text = page.get_textpage().get_text_bounded().replace('\r', '')
            page.close()
            if text.splitlines()[0].strip() != str(num):
                raise ValueError(f"Unexpected page marker in {act}, page {num}")
            text = re.sub(r"(?m)^IndiaCode\s*$", "", text.split('\n', 1)[1])
            text = re.split(r"(?m)^1\. 1st (?:day of )?July, 2024", text)[0]
            if act in ("RTI", "CPA"):
                text = re.split(r"(?m)^1\. (?:The words|Subs\.|Ins\.|20th July, 2020)", text)[0]
                text = text.removesuffix("IndiaCode")
            pages[num] = text
    starts = []
    for n, p, _ in rows:
        matches = list(re.finditer(rf"(?m)^[ \t]*{n}\.\s*—?[A-Z]", pages[p]))
        if len(matches) != 1:
            raise ValueError(f"Ambiguous heading {act} {n} on page {p}")
        starts.append((p, matches[0].start()))
    starts.append((last, len(pages[last])))
    for (n, page, _), (p, start), (end_page, end) in zip(rows, starts, starts[1:]):
        raw = '\n'.join(pages[i][start if i == p else 0:end if i == end_page else None]
                        for i in range(p, end_page + 1))
        raw = re.split(r'(?m)^\s*(?:PART|CHAPTER) [IVXLCDM]+\b', raw)[0]
        body = " ".join(raw.split())
        heading = re.split("—|––", body.removeprefix(f"{n}.").lstrip(" —"), 1)[0].strip(" .")
        if not body.startswith(f"{n}.") or not 2 <= len(heading) < 460:
            raise ValueError(f"Check text of {act} {n}")
        yield act, n, page, heading, body


def documents(rows):
    topics = json.loads((research.ROOT / "topics.json").read_text(encoding="utf8"))
    for act, n, page, heading, body in rows:
        if topic := topics.get(f"{act}:{n}"):
            yield [act, n, page, heading, "", topic]
        extra = research.NOTES.get(f"{act}:{n}", ("", ""))[0]
        yield [act, n, page, heading, "", (heading + " " + extra).strip()]
        words = body.split()
        for i in range(0, len(words), 88):
            passage = " ".join(words[i:i + 110])
            yield [act, n, page, heading, passage, heading + ". " + passage]
            if i + 110 >= len(words):
                break


def build():
    import numpy as np
    HOME.mkdir(exist_ok=True)
    for name, digest in ASSETS.items():
        fetch(HOME / Path(name).name, [f"https://huggingface.co/{MODEL}/resolve/{rev}/{name}"
                                       for rev in (VERSION, "main")], digest)
    rows = []
    for act, source in research.SOURCES.items():
        data = fetch(HOME / (act + ".pdf"), [source["url"]], source["sha256"])
        rows.extend(extract(act, data))
        print(f"Verified {act} ({source['edition']})", flush=True)
    if len(rows) != len(research.ROWS):
        raise ValueError("Incomplete index")
    encoder = Encoder(HOME)
    docs = list(documents(rows))
    order = sorted(range(len(docs)), key=lambda i: len(docs[i][-1]))
    matrix = np.empty((len(docs), 384), dtype=np.float32)
    for start in range(0, len(order), 16):
        batch = order[start:start + 16]
        matrix[batch] = encoder.encode([docs[i][-1] for i in batch])
        if start % 512 == 0:
            print(f"Encoded {start + len(batch)} of {len(docs)}", flush=True)
    doc_bytes = json.dumps([d[:5] for d in docs], ensure_ascii=False).encode()
    if not np.isfinite(matrix).all():
        raise ValueError("Invalid embeddings")
    revision = hashlib.sha256(FORMAT.encode() + research.REVISION.encode() + doc_bytes +
                              matrix.tobytes()).hexdigest()
    with tempfile.NamedTemporaryFile(dir=HOME, suffix=".npz", delete=False) as file:
        np.savez(file, docs=np.frombuffer(doc_bytes, dtype=np.uint8), matrix=matrix,
                 source=research.REVISION, revision=revision, format=FORMAT)
    Path(file.name).replace(HOME / "passages-v2.npz")
    print(f"Ready: {len(rows)} sections, {len(docs)} vectors. Restart the API.")


def check_sources():
    issues = []
    for act, meta in (research.SOURCES | authorities.MANIFEST).items():
        try:
            with urlopen(meta['url'], timeout=60) as r:
                verify(r.read(32 * 1024 * 1024), meta['sha256'])
        except (OSError, ValueError) as error:
            issues.append(act)
            status = "PDF changed" if isinstance(error, ValueError) else "unavailable"
            print(f"{act} · {status}. Review the official source and edition.")
        else:
            print(f"{act} matches the {meta['edition']} PDF. Check later amendments separately.")
    if issues:
        raise SystemExit("Review required: " + ", ".join(issues) + ". No files were changed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-sources", action="store_true", help="compare the live PDFs to the manifest")
    args = parser.parse_args()
    check_sources() if args.check_sources else build()
