"use client";
import React from "react";
import {
  Badge,
  Button,
  Empty,
  Heading,
  Icon,
  Notice,
  Panel,
  downloadText,
} from "@/shared/ui";
import { languages, type ScanLanguage } from "./ocr";
import { readFile, exportWord, type Report } from "./documents";
export class DraftingScreen extends React.Component<
  { templates: string[]; onSaved: (title: string, body: string) => void },
  { template: string; draft: string; title: string }
> {
  state = { template: this.props.templates[0] || "", draft: "", title: "" };
  render() {
    const { templates } = this.props;
    if (!templates.length)
      return (
        <Empty
          title="No templates available"
          description="An administrator can enable templates. Your saved drafts remain in the case workspace."
        />
      );
    const template = templates.includes(this.state.template)
      ? this.state.template
      : templates[0];
    return (
      <>
        <Heading
          eyebrow="LEGAL TOOLS"
          title="Document drafting"
          description="Prepare an editable preliminary outline for professional review."
        />
        <div className="two-col">
          <Panel>
            <h3>Draft details</h3>
            <p className="muted">Use fictional details for this demo.</p>
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const title = String(data.get("title"));
                const facts = String(data.get("facts"));
                const draft = `PRELIMINARY SAMPLE — NOT FOR FILING\n\n${template.toUpperCase()}\n\nSubject: ${title}\n\nBackground (user-supplied):\n${facts}\n\nRequested outcome:\n${data.get("outcome")}\n\nItems for professional review:\n- Applicable law and jurisdiction\n- Required parties, dates and supporting documents\n- Filing requirements and deadlines\n\nNo statutory citations have been verified.`;
                this.setState({ draft, title });
              }}
            >
              <label>
                Template
                <select
                  value={template}
                  onChange={(e) =>
                    this.setState({ template: e.target.value, draft: "" })
                  }
                >
                  {templates.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Subject
                <input
                  name="title"
                  placeholder="e.g. Sample product issue"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Background
                <textarea
                  name="facts"
                  placeholder="Describe fictional facts and dates"
                  rows={5}
                  required
                  maxLength={2000}
                />
              </label>
              <label>
                Requested outcome
                <input
                  name="outcome"
                  placeholder="e.g. Written response"
                  required
                  maxLength={300}
                />
              </label>
              <Button type="submit">
                <Icon name="spark" size={17} /> Generate sample outline
              </Button>
            </form>
          </Panel>
          <Panel>
            <div className="section-head">
              <h3>Draft preview</h3>
              <Badge tone="amber">Preliminary</Badge>
            </div>
            {this.state.draft ? (
              <>
                <textarea
                  aria-label="Editable draft preview"
                  maxLength={10000}
                  className="draft-preview"
                  rows={18}
                  value={this.state.draft}
                  onChange={(e) => this.setState({ draft: e.target.value })}
                />
                <div className="button-row">
                  <Button
                    onClick={() =>
                      downloadText(
                        "blis-preliminary-draft.txt",
                        this.state.draft,
                      )
                    }
                  >
                    <Icon name="download" size={17} /> Download TXT
                  </Button>
                  <Button
                    kind="secondary"
                    onClick={() => exportWord(this.state.draft)}
                  >
                    Download DOCX
                  </Button>
                  <Button
                    kind="secondary"
                    onClick={() =>
                      this.props.onSaved(this.state.title, this.state.draft)
                    }
                  >
                    Save draft
                  </Button>
                </div>
              </>
            ) : (
              <Empty
                icon="file"
                title="Your draft will appear here"
                description="Complete the form to generate a local sample outline."
              />
            )}
            <Notice>
              Review these sample outlines with a qualified professional before
              use.
            </Notice>
          </Panel>
        </div>
      </>
    );
  }
}
export function UploadScreen({ kind }: { kind: "judgments" | "documents" }) {
  const judgment = kind === "judgments";
  const [file, setFile] = React.useState<File | null>(null);
  const [report, setReport] = React.useState<Report | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const input = React.useRef<HTMLInputElement>(null);
  const [scan, setScan] = React.useState(false);
  const [language, setLanguage] = React.useState<ScanLanguage>("eng");
  const [progress, setProgress] = React.useState("");
  const controller = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => controller.current?.abort(), []);
  const image = /\.(png|jpe?g)$/i.test(file?.name || "");
  const pdf = /\.pdf$/i.test(file?.name || "");
  const ocr = image || (pdf && scan);
  const action = judgment ? "Summarize judgment" : "Analyze document";
  const clear = () => {
    setReport(null);
    setError("");
    setFile(null);
    if (input.current) input.current.value = "";
  };
  async function processFile() {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setReport(null);
    const run = new AbortController();
    controller.current = run;
    setProgress("");
    try {
      const result = await readFile(
        file,
        judgment,
        ocr
          ? { language, signal: run.signal, progress: setProgress }
          : undefined,
      );
      if (!run.signal.aborted) setReport(result);
    } catch (e) {
      if (run.signal.aborted) return;
      const detail =
        e instanceof Error &&
        /^(OCR|No selectable|Please choose|Choose a non-empty|Use a shorter|The DOCX|Invalid PDF)/.test(
          e.message,
        )
          ? e.message
          : "Cannot read this file. Use an unencrypted PDF, a DOCX or a UTF-8 text file.";
      setError(detail);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }
  return (
    <>
      <Heading
        eyebrow="LEGAL TOOLS"
        title={judgment ? "Judgment summarization" : "Document analysis"}
        description="Review selected passages with page or paragraph references."
      />
      <div className="two-col">
        <Panel>
          <h3>{judgment ? "Select a judgment" : "Select a document"}</h3>
          <p className="muted">
            Use fictional examples. Files stay on this device. For a scan,
            select the printed language and check names, numbers and dates
            against the original.
          </p>
          <label className="upload-zone">
            <Icon name="upload" size={34} />
            <b>{file?.name || "Choose a sample file"}</b>
            <span>PDF, TXT, DOCX, PNG or JPEG · up to 10 MB</span>
            <input
              ref={input}
              type="file"
              disabled={busy}
              aria-label="Choose sample file"
              accept=".pdf,.txt,.docx,.png,.jpg,.jpeg"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                const invalid =
                  f &&
                  (!/\.(pdf|txt|docx|png|jpe?g)$/i.test(f.name) ||
                    !f.size ||
                    f.size > 10 * 1024 * 1024);
                setReport(null);
                setScan(false);
                setFile(invalid ? null : f);
                setError(
                  invalid
                    ? "Select a PDF, TXT, DOCX, PNG or JPEG up to 10 MB."
                    : "",
                );
              }}
            />
          </label>
          {pdf && (
            <label className="scan-option">
              <input
                type="checkbox"
                disabled={busy}
                checked={scan}
                onChange={(e) => {
                  setScan(e.target.checked);
                  setReport(null);
                }}
              />
              Read scanned pages with OCR · up to 10
            </label>
          )}
          {ocr && (
            <div className="form">
              <label>
                Printed language
                <select
                  disabled={busy}
                  value={language}
                  onChange={(e) => {
                    setLanguage(e.target.value as ScanLanguage);
                    setReport(null);
                  }}
                >
                  {Object.entries(languages).map(([id, name]) => (
                    <option value={id} key={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {busy && ocr && (
            <div className="scan-option" role="status">
              {progress}
              <Button
                kind="secondary"
                onClick={() => controller.current?.abort()}
              >
                Cancel OCR
              </Button>
            </div>
          )}
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <div className="button-row">
            <Button disabled={!file || busy} onClick={processFile}>
              {busy ? "Reading…" : action}
            </Button>
            {(file || error) && (
              <Button kind="secondary" disabled={busy} onClick={clear}>
                Clear file
              </Button>
            )}
          </div>
        </Panel>
        <Panel>
          <div className="section-head">
            <h3>{judgment ? "Judgment extracts" : "Document extracts"}</h3>
            <Badge>On device</Badge>
          </div>
          {report ? (
            <div className="document-output" aria-live="polite">
              <p>
                {report.words.toLocaleString()} words · {report.count}{" "}
                {file?.name.toLowerCase().endsWith(".pdf")
                  ? "pages"
                  : image
                    ? "image"
                    : "paragraphs"}
              </p>
              <Notice>
                Keyword matches may miss important passages. Check the original
                before drawing conclusions.
              </Notice>
              {!!report.empty.length && (
                <p role="status">
                  No text on {report.empty.slice(0, 5).join(", ")}
                  {report.empty.length > 5 ? "…" : ""}. Try OCR for scanned
                  pages.
                </p>
              )}
              {!!report.scans.length && (
                <section className="result-block">
                  <h4>Recognized text</h4>
                  <p className="muted small">
                    OCR confidence is an estimate. The topic filters below use
                    English keywords.
                  </p>
                  {report.scans.map((row) => (
                    <details key={row.source} className="source-extract">
                      <summary>
                        {row.source} · {row.confidence}% confidence
                      </summary>
                      <p className="record-text">{row.text}</p>
                    </details>
                  ))}
                  <Button
                    kind="secondary"
                    onClick={() =>
                      downloadText(
                        "blis-ocr.txt",
                        report.scans
                          .map((r) => r.source + "\n" + r.text)
                          .join("\n\n"),
                      )
                    }
                  >
                    Download OCR text
                  </Button>
                </section>
              )}
              {report.groups.map((group) => (
                <section className="result-block" key={group.label}>
                  <h4>{group.label}</h4>
                  {group.entries.length ? (
                    group.entries.map((e, i) => (
                      <blockquote key={i}>
                        <small>{e.source}</small>
                        <p>{e.text}</p>
                      </blockquote>
                    ))
                  ) : (
                    <p className="muted">No clear match found.</p>
                  )}
                </section>
              ))}
              <Button
                kind="secondary"
                onClick={() =>
                  downloadText(
                    "blis-extracts.txt",
                    report.groups
                      .map(
                        (g) =>
                          g.label +
                          "\n" +
                          g.entries
                            .map((e) => "[" + e.source + "] " + e.text)
                            .join("\n"),
                      )
                      .join("\n\n"),
                  )
                }
              >
                Download extracts
              </Button>
            </div>
          ) : (
            <Empty
              icon="book"
              title="No analysis yet"
              description="Choose a text document or a printed scan to get started."
            />
          )}
        </Panel>
      </div>
    </>
  );
}
export { ResearchScreen } from "./research";
const rights = [
  [
    "Consumer awareness",
    "Purchase records, service correspondence and official consumer resources.",
  ],
  [
    "Tenancy information",
    "Rental agreements, notices and relevant local rules.",
  ],
  [
    "Workplace information",
    "Employment documents, pay records and applicable labour resources.",
  ],
  [
    "Access to information",
    "Official public-information resources and application records.",
  ],
  [
    "Family matters",
    "Organize relevant documents and questions for qualified review.",
  ],
  [
    "Cyber awareness",
    "Official reporting resources and safe record preservation.",
  ],
];
export function RightsScreen({
  onSelect,
}: {
  onSelect: (title: string, body: string) => void;
}) {
  return (
    <>
      <Heading
        eyebrow="RESOURCES"
        title="Know your rights"
        description="Explore introductory legal research topics in plain language."
      />
      <div className="card-grid">
        {rights.map(([title, body]) => (
          <button
            className="tool-card"
            key={title}
            onClick={() => onSelect(title, body)}
          >
            <span className="icon-tile">
              <Icon name="shield" />
            </span>
            <h3>{title}</h3>
            <p>{body}</p>
            <span className="text-link">
              Explore topic <Icon name="arrow" size={16} />
            </span>
          </button>
        ))}
      </div>
      <Notice>
        Educational topic cards are not legal advice or verified statutory
        summaries.
      </Notice>
    </>
  );
}
