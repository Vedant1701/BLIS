import { Unzip, UnzipInflate, strToU8, zipSync } from "fflate";

import { scanner, renderScan, imageScan, type ScanOptions } from "./ocr";

const maxText = 750000;
export type Entry = { source: string; text: string; confidence?: number };
type Group = { label: string; rule: RegExp };
export type Report = {
  scans: Entry[];
  empty: string[];
  count: number;
  words: number;
  groups: { label: string; entries: Entry[] }[];
};
const judgments: Group[] = [
  {
    label: "Background",
    rule: /\b(facts?|filed|appellant|respondent|applicant|petitioner|plaintiff|defendant)\b/i,
  },
  {
    label: "Questions before the court",
    rule: /\b(whether|issues?|questions?|dispute|contends?)\b/i,
  },
  {
    label: "Reasons and order",
    rule: /\b(held|hold|reasons?|conclude|hence|ordered|dismissed|allowed|directed|disposed|therefore|accordingly|quashed)\b/i,
  },
];
const documents: Group[] = [
  {
    label: "Purpose and parties",
    rule: /\b(agreement|between|whereas|party|parties|purpose|subject|tenant|owner|vendor)\b/i,
  },
  {
    label: "Duties and dates",
    rule: /\b(shall|must|required|due|within|pay|days|months|deadline|expiry|renewal)\b/i,
  },
  {
    label: "Clauses to review",
    rule: /\b(liability|arbitration|penalty|damages|dispute|termination|terminate|confidential|indemnity|jurisdiction|notice)\b/i,
  },
];

export function review(rows: Entry[], judgment: boolean): Report {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  let words = 0;
  for (const row of rows) {
    const text = row.text.replace(/\s+/g, " ").trim();
    if (!text) continue;
    words += text.split(" ").length;
    for (const part of text.split(/(?<=[.?!;])\s+(?=[A-Z0-9])/)) {
      const clipped = part.length > 600 ? part.slice(0, 597) + "…" : part;
      if (!seen.has(clipped) && clipped.trim()) {
        entries.push({ source: row.source, text: clipped });
        seen.add(clipped);
      }
    }
  }
  if (!entries.length)
    throw Error(
      "No selectable or recognized text found. Try OCR or a clearer scan.",
    );
  const groups = (judgment ? judgments : documents).map(
    ({ label, rule }, i) => {
      const matches = entries.filter((e) => rule.test(e.text));
      return {
        label,
        entries: i === 2 ? matches.slice(-3) : matches.slice(0, 3),
      };
    },
  );
  if (!groups.some((g) => g.entries.length))
    groups.unshift({ label: "Opening text", entries: entries.slice(0, 3) });
  return {
    words,
    count: rows.length,
    groups,
    scans: rows.filter((r) => r.confidence !== undefined),
    empty: rows.filter((r) => !r.text.trim()).map((r) => r.source),
  };
}

function paragraphs(lines: string[]): Entry[] {
  return lines
    .map((text, i) => ({ source: "Paragraph " + (i + 1), text }))
    .filter((r) => r.text.trim());
}

function wordText(bytes: Uint8Array) {
  const parts: Uint8Array[] = [];
  let size = 0,
    done = false,
    files = 0;
  const zip = new Unzip((file) => {
    if (++files > 4000)
      throw Error("This file contains too many internal parts.");
    if (file.name !== "word/document.xml") return;
    if (done || (file.originalSize ?? 0) > 6_000_000)
      throw Error("The DOCX document is too large.");
    file.ondata = (error, data, last) => {
      if (error) throw error;
      size += data.length;
      if (size > 6_000_000) throw Error("The DOCX document is too large.");
      parts.push(data);
      done = last;
    };
    file.start();
  });
  zip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 4096)
    zip.push(bytes.subarray(i, i + 4096), i + 4096 >= bytes.length);
  if (!done) throw Error("Cannot locate text in this DOCX file.");
  const data = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    data.set(part, offset);
    offset += part.length;
  }
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(data);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("Unsupported DOCX structure.");
  const dom = new DOMParser().parseFromString(xml, "application/xml");
  if (dom.querySelector("parsererror")) throw Error("Invalid DOCX text.");
  return paragraphs(
    Array.from(dom.getElementsByTagNameNS("*", "p"), (p) =>
      Array.from(p.getElementsByTagNameNS("*", "t"), (n) => n.textContent).join(
        "",
      ),
    ),
  );
}

export async function readFile(
  file: File,
  judgment: boolean,
  options?: ScanOptions,
) {
  const engine = options ? scanner(options) : undefined;
  try {
    return review(await extractRows(file, engine, options?.signal), judgment);
  } finally {
    await engine?.close();
  }
}
export async function extractRows(
  file: File,
  engine?: ReturnType<typeof scanner>,
  signal?: AbortSignal,
) {
  if (!file.size || file.size > 10 * 1024 * 1024)
    throw Error("Choose a non-empty file under 10 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let rows: Entry[] = [];
  if (/\.pdf$/i.test(file.name)) {
    if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-")
      throw Error("Invalid PDF header.");
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const task = pdf.getDocument({
      data: bytes,
      enableXfa: false,
      useWorkerFetch: false,
      disableFontFace: true,
    });
    let total = 0;
    try {
      const doc = await task.promise;
      if (doc.numPages > 200)
        throw Error("Please choose a PDF with at most 200 pages.");
      for (let page = 1; page <= doc.numPages; page++) {
        signal?.throwIfAborted();
        const current = await doc.getPage(page);
        const items = await current.getTextContent();
        const text = items.items
          .map((it) => ("str" in it ? it.str : ""))
          .join(" ");
        const row =
          !text.trim() && engine
            ? await engine.recognize(await renderScan(current), "Page " + page)
            : { source: "Page " + page, text };
        total += row.text.length;
        if (total > maxText) throw Error("Please choose a shorter document.");
        rows.push(row);
        current.cleanup();
      }
    } finally {
      await task.destroy();
    }
  } else if (/\.docx$/i.test(file.name)) {
    rows = wordText(bytes);
  } else if (engine && /\.(png|jpe?g)$/i.test(file.name)) {
    if (
      !(
        bytes[0] === 0x89 &&
        bytes[1] === 80 &&
        bytes[2] === 78 &&
        bytes[3] === 71
      ) &&
      !(bytes[0] === 255 && bytes[1] === 216)
    )
      throw Error("OCR needs a PNG or JPEG image.");
    rows = [await engine.recognize(await imageScan(file), "Image 1")];
  } else if (/\.txt$/i.test(file.name)) {
    if (bytes.includes(0) || bytes.length > maxText * 4)
      throw Error("Use a shorter UTF-8 text file.");
    rows = paragraphs(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes).split(/\r?\n/),
    );
  } else throw Error("Unsupported format.");
  if (rows.reduce((n, r) => n + r.text.length, 0) > maxText)
    throw Error("Please choose a shorter document.");
  return rows;
}

export function exportWord(text: string) {
  const body = text
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .split(/\r?\n/)
    .map(
      (line) =>
        '<w:p><w:r><w:t xml:space="preserve">' + line + "</w:t></w:r></w:p>",
    )
    .join("");
  const data = zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    "word/document.xml": strToU8(
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        body +
        "<w:sectPr/></w:body></w:document>",
    ),
  });
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(data)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "blis-draft.docx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
