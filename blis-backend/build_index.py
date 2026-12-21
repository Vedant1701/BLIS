"""Rebuild the locator index from pinned India Code editions. Requires pdftotext."""
import hashlib
import json
import re
import subprocess
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).with_name("corpus")
STOP = set("""the an and for from are any that there where other with without this his her their under into
when which who shall may she has been such etc cases case person persons certain than upon whom not
offence offences section sections its against commission relating under made being have""".split())


def extract(pdf, source):
    if hashlib.sha256(pdf).hexdigest() != source["sha256"]:
        raise ValueError("Unexpected edition. Review the official PDF before updating the manifest.")
    text = subprocess.run(["pdftotext", "-layout", "-", "-"], input=pdf, capture_output=True,
                          check=True).stdout.decode("utf8")
    cursor = text.rfind("\n", 0, text.rindex("1. Short title,")) + 1
    rows = []
    for number in range(1, source["sections"] + 1):
        match = re.compile(rf"(?m)^[ \t\f]*({number})\.\s*—?([A-Z])").search(text, cursor)
        if not match:
            raise ValueError(f"Missing section {number}")
        cursor = match.start(2)
        page = text.count("\f", 0, match.start(1)) + 1
        heading = re.split("—|––", text[cursor:cursor+460], 1)[0]
        if len(heading) >= 460:
            raise ValueError(f"Check section heading {number}")
        words = sorted(set(re.findall("[a-z]{3,}", heading.lower())) - STOP)
        rows.append([number, page, " ".join(words)])
    return rows


if __name__ == "__main__":
    manifest = json.loads((ROOT / "sources.json").read_text())
    index = {}
    for code, source in manifest.items():
        with urlopen(source["url"], timeout=60) as response:
            index[code] = extract(response.read(), source)
    (ROOT / "index.json").write_text(json.dumps(index, separators=(",", ":")), encoding="utf8")
