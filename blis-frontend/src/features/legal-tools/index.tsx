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
const templates = [
  "Consumer complaint outline",
  "RTI application outline",
  "Legal notice outline",
  "Case brief outline",
];
export class DraftingScreen extends React.Component<
  { onSaved: (title: string, body: string) => void },
  { template: string; draft: string; title: string }
> {
  state = { template: templates[0], draft: "", title: "" };
  render() {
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
                const draft = `PRELIMINARY SAMPLE — NOT FOR FILING\n\n${this.state.template.toUpperCase()}\n\nSubject: ${title}\n\nBackground (user-supplied):\n${facts}\n\nRequested outcome:\n${data.get("outcome")}\n\nItems for professional review:\n- Applicable law and jurisdiction\n- Required parties, dates and supporting documents\n- Filing requirements and deadlines\n\nNo statutory citations have been verified.`;
                this.setState({ draft, title });
              }}
            >
              <label>
                Template
                <select
                  value={this.state.template}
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
              Demo templates are not validated for legal filing. PDF/DOCX export
              requires backend integration.
            </Notice>
          </Panel>
        </div>
      </>
    );
  }
}
export class UploadScreen extends React.Component<
  { kind: "judgments" | "documents" },
  { file: File | null; submitted: boolean; error: string }
> {
  state = { file: null as File | null, submitted: false, error: "" };
  render() {
    const judgment = this.props.kind === "judgments";
    return (
      <>
        <Heading
          eyebrow="LEGAL TOOLS"
          title={judgment ? "Judgment summarization" : "Document analysis"}
          description={
            judgment
              ? "Inspect the planned facts, issues and decision-summary workflow."
              : "Review the planned document-understanding workflow."
          }
        />
        <div className="two-col">
          <Panel>
            <h3>{judgment ? "Select a judgment" : "Select a document"}</h3>
            <p className="muted">
              Only use a fictional sample file. The contents are not uploaded or
              analyzed.
            </p>
            <label className="upload-zone">
              <Icon name="upload" size={34} />
              <b>
                {this.state.file
                  ? this.state.file.name
                  : "Choose a sample file"}
              </b>
              <span>PDF, TXT or DOCX · maximum 10 MB</span>
              <input
                aria-label="Choose sample file"
                type="file"
                accept=".pdf,.txt,.docx"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  const error =
                    f &&
                    (!/\.(pdf|txt|docx)$/i.test(f.name) ||
                      f.size > 10 * 1024 * 1024)
                      ? "Select a PDF, TXT or DOCX under 10 MB."
                      : "";
                  this.setState({
                    file: error ? null : f,
                    submitted: false,
                    error,
                  });
                }}
              />
            </label>
            {this.state.error && (
              <p role="alert" className="error-text">
                {this.state.error}
              </p>
            )}
            <Button
              disabled={!this.state.file}
              onClick={() => this.setState({ submitted: true })}
            >
              <Icon name="spark" size={17} /> Preview analysis workflow
            </Button>
          </Panel>
          <Panel>
            <div className="section-head">
              <h3>Analysis output</h3>
              <Badge tone="amber">Preview only</Badge>
            </div>
            {this.state.submitted ? (
              <>
                <Notice>
                  No OCR or AI analysis is connected. File contents have not
                  been read.
                </Notice>
                {(judgment
                  ? ["Facts", "Legal issues", "Ratio decidendi"]
                  : ["Document overview", "Key clauses", "Items for review"]
                ).map((x) => (
                  <div className="result-block" key={x}>
                    <h4>{x}</h4>
                    <p className="muted">Awaiting verified backend analysis.</p>
                  </div>
                ))}
              </>
            ) : (
              <Empty
                icon="book"
                title="No analysis yet"
                description="Select a sample file to preview the output structure."
              />
            )}
          </Panel>
        </div>
      </>
    );
  }
}
const laws = [
  {
    title: "Bharatiya Nyaya Sanhita (BNS)",
    old: "Indian Penal Code (IPC)",
    category: "Criminal law",
  },
  {
    title: "Bharatiya Nagarik Suraksha Sanhita (BNSS)",
    old: "Code of Criminal Procedure (CrPC)",
    category: "Criminal procedure",
  },
  {
    title: "Bharatiya Sakshya Adhiniyam (BSA)",
    old: "Indian Evidence Act",
    category: "Evidence law",
  },
];
export class ResearchScreen extends React.Component<
  { mapping?: boolean },
  { query: string; submitted: string }
> {
  state = { query: "", submitted: "" };
  render() {
    const mapping = this.props.mapping;
    const results = laws.filter((x) =>
      `${x.title} ${x.old} ${x.category}`
        .toLowerCase()
        .includes(this.state.submitted.toLowerCase()),
    );
    return (
      <>
        <Heading
          eyebrow="LEGAL RESEARCH"
          title={mapping ? "Statutory cross-reference" : "Precedent search"}
          description={
            mapping
              ? "Explore legacy and newer statutory families; section-level mappings require verification."
              : "Search the planned semantic case-law interface."
          }
        />
        <Panel>
          <form
            className="search-form"
            onSubmit={(e) => {
              e.preventDefault();
              this.setState({ submitted: this.state.query.trim() });
            }}
          >
            <div className="search-input">
              <Icon name="search" />
              <input
                aria-label="Search legal research"
                placeholder={
                  mapping
                    ? "Search IPC, BNS, CrPC…"
                    : "Enter a legal topic or case name"
                }
                value={this.state.query}
                onChange={(e) => this.setState({ query: e.target.value })}
              />
            </div>
            <Button type="submit">Search</Button>
          </form>
        </Panel>
        {mapping ? (
          <div className="stack">
            {results.length ? (
              results.map((x) => (
                <Panel key={x.title}>
                  <div className="section-head">
                    <Badge>{x.category}</Badge>
                    <Badge tone="amber">Section mapping unavailable</Badge>
                  </div>
                  <div className="mapping-row">
                    <div>
                      <small>Legacy statute</small>
                      <h3>{x.old}</h3>
                    </div>
                    <Icon name="swap" size={24} />
                    <div>
                      <small>Newer statute family</small>
                      <h3>{x.title}</h3>
                    </div>
                  </div>
                  <a
                    className="text-link"
                    href="https://www.indiacode.nic.in/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    View official source <Icon name="external" size={15} />
                  </a>
                </Panel>
              ))
            ) : (
              <Panel>
                <Empty
                  title="No matching statute families"
                  description="Try IPC, BNS or evidence."
                />
              </Panel>
            )}
          </div>
        ) : (
          <Panel>
            <Empty
              icon="search"
              title={
                this.state.submitted
                  ? "Live search is not connected"
                  : "Find relevant judicial decisions"
              }
              description={
                this.state.submitted
                  ? `Search preview for “${this.state.submitted}”. No case results have been fabricated.`
                  : "Enter a search term to preview the research workflow."
              }
            />
            <a
              href="https://www.sci.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              Supreme Court official website <Icon name="external" size={15} />
            </a>
          </Panel>
        )}
      </>
    );
  }
}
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
