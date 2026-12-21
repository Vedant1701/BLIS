"use client";
import React from "react";
import { Badge, Button, Heading, Notice, Panel } from "@/shared/ui";
import { extractRows, type Entry } from "./documents";
import pairs from "./correspondence.json";

const source =
  "https://www.ncrb.mha.gov.in/uploads/SankalanPortal/SectionTableBNS.html";

function Correspondence({ query }: { query: string }) {
  const input = query
    .toUpperCase()
    .replace(/\b(?:SEC(?:TION)?\.?|§)\s*/g, "")
    .replace(/\s|-/g, "");
  const ref = input.match(/^(IPC|BNS)(\d{1,3}[A-Z]{0,2})$/);
  const data = ref
    ? pairs.filter(([i, b]) => String(ref[1] === "IPC" ? i : b) === ref[2])
    : [];
  return (
    <Panel>
      <div className="section-head">
        <h3>Indian Penal Code (IPC)</h3>
        <Badge>NCRB</Badge>
      </div>
      {data.length ? (
        data.map(([i, b]) => (
          <div key={i + "-" + b} className="mapping-row">
            <strong>IPC §{i}</strong>
            <span aria-label="Corresponds to">↔</span>
            <strong>BNS §{b}</strong>
          </div>
        ))
      ) : (
        <p className="muted">
          {ref
            ? "No verified pair in this index. Check the full source table."
            : "Include the Act and section number. Try IPC 420, IPC 498A or BNS 303."}
        </p>
      )}
      <Notice>
        These are section-level references. Wording, scope and dates may differ.
        Check the exact subsection in the official table.
      </Notice>
      <a className="text-link" href={source} target="_blank" rel="noreferrer">
        Open the NCRB comparison table
      </a>
    </Panel>
  );
}

type Paper = { name: string; rows: Entry[] };
function searchPapers(papers: Paper[], query: string) {
  const tokens = Array.from(
    new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []),
  ).slice(0, 15);
  if (!tokens.length) return [];
  const results = [];
  for (const { name, rows } of papers) {
    let best = null;
    for (const row of rows) {
      const text = row.text.replace(/\s+/g, " ");
      const clean = text.toLowerCase();
      const offsets = tokens.map((t) => clean.indexOf(t)).filter((n) => n >= 0);
      if (!offsets.length) continue;
      const weight =
        offsets.length + (clean.includes(query.toLowerCase()) ? 1 : 0);
      if (!best || weight > best.weight) {
        const start = Math.max(0, Math.min(...offsets) - 90);
        best = {
          weight,
          name,
          source: row.source,
          text:
            (start ? "…" : "") +
            text.slice(start, start + 420) +
            (text.length > start + 420 ? "…" : ""),
        };
      }
    }
    if (best) results.push(best);
  }
  return results.sort((a, b) => b.weight - a.weight);
}

export function ResearchScreen({ mapping = false }: { mapping?: boolean }) {
  const [papers, setPapers] = React.useState<Paper[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [submitted, setSubmitted] = React.useState("");
  const picker = React.useRef<HTMLInputElement>(null);
  const matches = React.useMemo(
    () => searchPapers(papers, submitted),
    [papers, submitted],
  );
  async function read(files: File[]) {
    setPapers([]);
    setError("");
    setSubmitted("");
    if (
      files.length > 10 ||
      files.reduce((n, f) => n + f.size, 0) > 25 * 1024 * 1024
    ) {
      setError("Choose up to 10 judgments totalling at most 25 MB.");
      return;
    }
    setBusy(true);
    try {
      const next: Paper[] = [];
      for (const file of files) {
        const rows = await extractRows(file);
        if (!rows.some((row) => row.text.trim())) throw Error();
        next.push({ name: file.name, rows });
      }
      setPapers(next);
    } catch {
      setError(
        "At least one file could not be read. Choose text-based PDF, DOCX or TXT files up to 10 MB each.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        eyebrow="LEGAL RESEARCH"
        title={mapping ? "Statutory cross-reference" : "Precedent search"}
        description={
          mapping
            ? "Compare IPC and BNS section numbers in either direction."
            : "Search judgments you select. The files stay in this tab."
        }
      />
      <Panel>
        {!mapping && (
          <>
            <label className="upload-zone">
              <b>
                {busy
                  ? "Reading files…"
                  : papers.length
                    ? papers.length + " judgments loaded"
                    : "Choose judgments"}
              </b>
              <span>Up to 10 files · 25 MB combined · PDF, DOCX or TXT</span>
              <input
                aria-label="Choose judgments"
                type="file"
                accept=".pdf,.docx,.txt"
                multiple
                disabled={busy}
                ref={picker}
                onChange={(e) => read(Array.from(e.target.files ?? []))}
              />
            </label>
            {error && (
              <p role="alert" className="error-text">
                {error}
              </p>
            )}
          </>
        )}
        <form
          className="search-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(query.trim());
          }}
        >
          <div className="search-input">
            <input
              aria-label="Search legal research"
              value={query}
              maxLength={180}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mapping ? "IPC 420 or BNS 303" : "Enter terms from the judgment"
              }
              required
            />
          </div>
          <Button type="submit" disabled={busy}>
            Search
          </Button>
          {!mapping && papers.length > 0 && (
            <Button
              kind="secondary"
              onClick={() => {
                if (picker.current) picker.current.value = "";
                setPapers([]);
                setSubmitted("");
                setQuery("");
              }}
            >
              Clear files
            </Button>
          )}
        </form>
      </Panel>
      {mapping ? (
        <Correspondence query={submitted} />
      ) : (
        <Panel>
          <h3>
            {!papers.length
              ? "Choose judgments to search"
              : submitted
                ? matches.length + " matching judgments"
                : "Enter a phrase to search"}
          </h3>
          <p className="muted">
            Results use word and phrase matches in your files. Verify each
            extract in the original decision.
          </p>
          {matches.map((m, i) => (
            <section className="result-block document-output" key={i}>
              <h4>{m.name}</h4>
              <blockquote>
                <small>{m.source}</small>
                <p>{m.text}</p>
              </blockquote>
            </section>
          ))}
          <a
            className="text-link"
            href="https://www.sci.gov.in/"
            target="_blank"
            rel="noreferrer"
          >
            Supreme Court official website
          </a>
        </Panel>
      )}
    </>
  );
}
