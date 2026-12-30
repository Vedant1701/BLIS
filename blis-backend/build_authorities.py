"""Check the Phase 10 manifest and rebuild the provision locator file with Poppler."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from urllib.request import urlopen

ROOT = Path(__file__).parent / "corpus"
LABEL = re.compile(r"(?m)^[ \t]*(?:(?:\d{1,2}[ \t]*)?\*?\[)?(\d{1,3}(?:-?[A-Z])*)[ \t]*\.[ \t]*(?:\d{1,2}\s*\[)?\[?(?=[A-Z])")
# These identifiers are bracketed in the table of contents (omitted or substituted).
RETIRED = set("2A 31 31D 32A 131A 144A 226A 228A 232 238 242 257A 259 268A 272 278 291 306 314 329A 359A 362".split())
RETIRED.update(str(n) for n in range(379, 392))
STOP = set("the and for of by or to in shall which part other provisions with respect certain under from articles as an article its".split())


def headings(pages, start, end):
    for page in range(start, end + 1):
        text = pages[page-1]
        for m in LABEL.finditer(text):
            yield m[1].replace("-", ""), page, text[m.end():m.end()+330], m[0].strip().startswith("[")


def extract(code, pages, expected):
    constitution = code == "COI"
    contents = list(headings(pages, 4, 30) if constitution else headings(pages, 3, 4))
    if constitution and {n for n, _, _, bracket in contents if bracket} != RETIRED:
        raise ValueError("Review changed constitutional entries")
    required = {n: text for n, _, text, _ in contents if not constitution or n not in RETIRED}
    if len(required) != expected:
        raise ValueError(f"Review table of contents for {code}: {len(required)}")
    rows = {}
    for number, page, body, _ in headings(pages, 33 if constitution else 5,
                                          {"COI":283, "LSA":20, "RTE":17}[code]):
        if number not in required:
            continue
        heading = re.split(r"—|––|⎯", body, 1)[0].strip(" .]\n")
        # Never match a numbered footnote just because its first digit agrees.
        def words(text):
            return re.findall("[a-z]+", text.lower())
        length = min(3, len(words(heading)))
        if not length or words(heading)[:length] != words(required[number])[:length]:
            continue
        if number in rows:
            raise ValueError(f"Duplicate {code} {number}")
        tokens = sorted(set(words(heading)) - STOP)
        rows[number] = [page, " ".join(tokens)]
    if list(rows) != list(required):
        raise ValueError(f"Review section order or missing headings in {code}: {set(required)-set(rows)}")
    return rows


def build(folder):
    result = {}
    sources = json.loads((ROOT / "authorities.json").read_text(encoding="utf8"))
    for code, meta in sources.items():
        if folder:
            data = (folder / (code + ".pdf")).read_bytes()
        else:
            with urlopen(meta["url"], timeout=90) as resp:
                data = resp.read(32 * 1024 * 1024)
        if hashlib.sha256(data).hexdigest() != meta["sha256"]:
            raise ValueError(f"{code} changed. Review the edition before indexing.")
        pages = subprocess.run(["pdftotext", "-layout", "-", "-"], input=data, capture_output=True,
                               check=True).stdout.decode("utf8").split("\f")
        if "pinpoint" in meta:
            text = " ".join(pages[meta["page"]-1].split()).lower()
            if meta["marker"] not in text:
                raise ValueError(f"Review judgment page for {code}")
        else:
            result[code] = extract(code, pages, meta["sections"])
        print("Verified", code)
    return json.dumps(result, separators=(",", ":")) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--folder", type=Path, help="Local PDFs named by manifest keys, e.g. COI.pdf")
    parser.add_argument("--write", action="store_true", help="Write locators after all checks pass")
    args = parser.parse_args()
    payload = build(args.folder)
    path = ROOT / "locators.json"
    if args.write:
        path.write_text(payload, encoding="utf8")
    elif path.read_text(encoding="utf8") != payload:
        raise SystemExit("Locator drift. Review the differences before using --write.")
