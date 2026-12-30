"use client";
import React from "react";
import { Badge, Button, downloadText, Icon, Notice, Panel } from "@/shared/ui";
import {
  Decisions,
  Library,
  identifier,
  label,
  query,
  reference,
  type Scope,
  type Shelf,
  type Change,
  type Decision,
} from "./Library";
export type Citation = {
  decisions?: Decision[];
  related?: string[];
  publisher?: string;
  caution?: string;
  act: string;
  section: number | string;
  title: string;
  page: number;
  edition: string;
  url: string;
  heading?: string;
  excerpt?: string;
  highlight?: string;
  guide?: string;
};

export type Lookup = {
  revision?: string;
  language?: string;
  context?: Scope;
  answer: string;
  passage_revision?: string;
  sources: Citation[];
  mode:
    | "section"
    | "judgment"
    | "keywords"
    | "hybrid"
    | "semantic"
    | "comparison"
    | "unmatched";
};
export type ChatMessage = Lookup & { question: string };
export const prompts = [
  "Article 21A vs RTE 3",
  "What is theft?",
  "How do I file an FIR?",
  "BSA Section 63",
  "RTI 6 vs RTI 7",
  "How do I file a consumer complaint?",
];
const starters = {
  English: prompts,
  Hindi: [
    "मुफ्त वकील",
    "चोरी क्या है?",
    "एफआईआर कैसे दर्ज करें?",
    "आरटीआई धारा ६",
    "RTI 6 vs RTI 7",
    "उपभोक्ता शिकायत कैसे करें?",
  ],
  Marathi: [
    "मोफत वकील",
    "चोरी म्हणजे काय?",
    "एफआयआर कसा नोंदवावा?",
    "आरटीआय कलम ६",
    "RTI 6 vs RTI 7",
    "ग्राहक तक्रार कशी करावी?",
  ],
};
function brief(m: ChatMessage, stale: boolean) {
  const lines = [
    "BLIS | Research brief",
    "Indian legal sources · " + (m.language || "English"),
    "Index " + (m.revision || "unknown"),
    stale
      ? "Saved result from a different or unknown index. Run the search again."
      : "",
    "Educational use only. Check the full Act, exceptions and subsequent amendments.",
    ...m.sources.flatMap((s, i) =>
      [
        "",
        (m.mode === "comparison"
          ? "Section " + (i + 1)
          : i
            ? "Related"
            : "Primary") +
          " · " +
          label(s),
        s.title,
        "Edition " + s.edition + " · Starts on PDF page " + s.page,
        s.url,
        s.caution,
        ...(s.decisions ?? []).flatMap((d) => [
          "Supreme Court of India · " + d.title,
          d.edition + " · " + d.docket + " · " + d.pinpoint,
          d.note,
          d.url,
        ]),
        s.guide && "Reading guide: " + s.guide,
        s.highlight && "Partial extract: " + s.highlight,
      ].filter(Boolean),
    ),
  ];
  downloadText(
    "BLIS-" + m.sources.map((s) => s.act + s.section).join("-") + ".txt",
    lines.join("\n"),
  );
}

function Reference({ source }: { source: Citation }) {
  return (
    <a
      className="law-reference"
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span>
        <b>{label(source)}</b> · PDF p. {source.page}
      </span>
      <span>
        {source.publisher || "India Code"} <Icon name="external" size={14} />
      </span>
    </a>
  );
}
export function ChatScreen({
  messages,
  bookmarks,
  topics,
  change,
  advocate = false,
  onSend,
  revision,
  defaultLanguage,
  passagesReady,
  onClear,
  onSource,
}: {
  messages: ChatMessage[];
  change: Change;
  bookmarks: Shelf["bookmarks"];
  topics: Shelf["topics"];
  advocate?: boolean;
  revision?: string;
  defaultLanguage: string;
  passagesReady?: boolean;
  onSend: (q: string, language: string, context?: Scope) => Promise<boolean>;
  onClear: () => void;
  onSource: (message: ChatMessage) => void;
}) {
  const [language, setLanguage] = React.useState<keyof typeof starters>(
    defaultLanguage === "Hindi" || defaultLanguage === "Marathi"
      ? defaultLanguage
      : "English",
  );
  const [tab, setTab] = React.useState<"ask" | "sources" | "saved">("ask");
  const [scope, setScope] = React.useState<Scope>();
  const [sending, setSending] = React.useState(false);
  async function send(q: string, standalone = false) {
    if (sending) return false;
    setSending(true);
    try {
      const ok = await onSend(q, language, standalone ? undefined : scope);
      if (ok && standalone) {
        setScope(undefined);
        setTab("ask");
      }
      return ok;
    } finally {
      setSending(false);
    }
  }
  React.useEffect(() => {
    const latest = messages.at(-1);
    if (!latest) {
      setScope(undefined);
      return;
    }
    // Only move an explicitly selected anchor. Never restore scope from saved history.
    const from = latest.context;
    const target = latest.sources[0];
    if (
      !from ||
      !target ||
      latest.mode !== "section" ||
      latest.revision !== revision
    )
      return;
    setScope((current) =>
      current &&
      current.act === from.act &&
      current.section === from.section &&
      current.revision === from.revision
        ? { act: target.act, section: target.section, revision: from.revision }
        : current,
    );
  }, [messages, revision]);
  const scroll = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = scroll.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, tab]);
  return (
    <div className="chat-layout">
      <Panel className="chat-history">
        <div className="section-head">
          <h3>Conversations</h3>
          <Button
            kind="secondary"
            onClick={() => {
              setTab("ask");
              onClear();
            }}
          >
            <Icon name="plus" size={16} /> New
          </Button>
        </div>
        <div className="history-item">
          <Icon name="chat" size={18} />
          <div>
            <b>Current conversation</b>
            <small>
              {messages.length} {messages.length === 1 ? "message" : "messages"}{" "}
              sent
            </small>
          </div>
        </div>
        <p className="muted small">
          {advocate
            ? "Searches stay in this tab until you clear them or sign out."
            : "Questions and results are saved to your account."}
        </p>
      </Panel>
      <Panel className="chat-main">
        <div className="chat-top">
          <span className="icon-tile">
            <Icon name="spark" />
          </span>
          <div>
            <h3>{advocate ? "Statute research" : "BLIS legal assistant"}</h3>
            <small className="muted">Constitution · 7 Acts · Judgments</small>
          </div>

          <button
            className="btn secondary mobile-chat-new"
            onClick={() => {
              setTab("ask");
              onClear();
            }}
            aria-label="New conversation"
          >
            <Icon name="plus" size={16} /> New
          </button>
        </div>
        <div className="research-tabs" role="group" aria-label="Research tools">
          {(["ask", "sources", "saved"] as const).map((t, i) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {
                ["Ask", "Explore sources", "Saved (" + bookmarks.length + ")"][
                  i
                ]
              }
            </button>
          ))}
        </div>
        {tab !== "ask" ? (
          <div className="chat-scroll">
            <Library
              key={tab}
              topics={topics}
              bookmarks={bookmarks}
              revision={revision}
              change={change}
              saved={tab === "saved"}
              busy={sending}
              open={(q) => send(q, true)}
            />
          </div>
        ) : (
          <>
            <div ref={scroll} className="chat-scroll" aria-live="polite">
              {!messages.length ? (
                <div className="chat-welcome">
                  <div className="chat-orb">
                    <Icon name="scale" size={38} />
                  </div>
                  <h2>How can BLIS help?</h2>
                  <p>
                    Search 1,747 provisions. Compare two with “vs” or explore
                    selected Supreme Court decisions.
                  </p>
                  <div className="prompt-list">
                    {starters[language].map((p) => (
                      <button
                        key={p}
                        disabled={sending}
                        onClick={() => send(p)}
                      >
                        {p}
                        <Icon name="arrow" size={17} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, i) => {
                  const stale = !m.revision || m.revision !== revision;
                  return (
                    <div className="message-pair" key={i}>
                      <div className="user-message">{m.question}</div>
                      <div className="assistant-message">
                        <span className="icon-tile small-tile">
                          <Icon name="spark" size={18} />
                        </span>
                        <div>
                          <div className="message-title">
                            BLIS{" "}
                            <Badge tone={m.sources.length ? "blue" : "amber"}>
                              {m.mode === "judgment"
                                ? "Case law"
                                : m.mode === "comparison"
                                  ? "Comparison"
                                  : m.mode === "section"
                                    ? m.sources[0]?.act === "COI"
                                      ? "Article lookup"
                                      : "Section lookup"
                                    : m.mode === "semantic"
                                      ? "Semantic match"
                                      : m.sources.length
                                        ? "Topic match"
                                        : "No match"}
                            </Badge>
                          </div>
                          {m.context && (
                            <small className="muted">
                              From {label(m.context)}
                            </small>
                          )}
                          <p
                            lang={
                              m.language === "Hindi"
                                ? "hi"
                                : m.language === "Marathi"
                                  ? "mr"
                                  : "en"
                            }
                          >
                            {m.answer}
                          </p>
                          {m.sources.length > 0 && (
                            <>
                              {stale && (
                                <p role="status">
                                  Saved result from an older or unknown index.
                                  Search again to check the edition.
                                </p>
                              )}
                              <div
                                className={
                                  m.mode === "comparison" ? "law-compare" : ""
                                }
                              >
                                {m.sources
                                  .slice(0, m.mode === "comparison" ? 2 : 1)
                                  .map((s) => (
                                    <div key={s.act + s.section}>
                                      <Reference source={s} />
                                      {s.caution && (
                                        <p className="muted small">
                                          {s.caution}
                                        </p>
                                      )}
                                      <small className="muted">
                                        Edition {s.edition} · Check later
                                        amendments
                                      </small>
                                      {m.mode === "comparison" && (
                                        <p>{s.guide}</p>
                                      )}
                                      {s.highlight && (
                                        <details className="matched-text">
                                          <summary>Matched passage</summary>
                                          <blockquote>{s.highlight}</blockquote>
                                          <small>
                                            Partial extract · Verify in the
                                            original PDF
                                          </small>
                                        </details>
                                      )}
                                      <Decisions source={s} />
                                      {!stale && s.related?.length ? (
                                        <div className="citation-links">
                                          Read next{" "}
                                          {s.related.map((ref) => (
                                            <button
                                              key={ref}
                                              disabled={sending}
                                              onClick={() =>
                                                send(
                                                  query(reference(ref)),
                                                  true,
                                                )
                                              }
                                            >
                                              {label(reference(ref))}
                                            </button>
                                          ))}
                                        </div>
                                      ) : null}
                                      {!stale && revision && (
                                        <div className="citation-actions">
                                          <button
                                            className="text-link law-info"
                                            onClick={() => {
                                              const saved = bookmarks.find(
                                                (b) =>
                                                  identifier(b) ===
                                                    identifier(s) &&
                                                  b.revision === revision,
                                              );
                                              void change(
                                                {
                                                  act: s.act,
                                                  section: s.section,
                                                  revision,
                                                },
                                                !!saved,
                                              );
                                            }}
                                          >
                                            {bookmarks.some(
                                              (b) =>
                                                identifier(b) ===
                                                  identifier(s) &&
                                                b.revision === revision,
                                            )
                                              ? "Remove saved citation"
                                              : "Save citation"}
                                          </button>
                                          <button
                                            className="text-link law-info"
                                            onClick={() =>
                                              setScope({
                                                act: s.act,
                                                section: s.section,
                                                revision,
                                              })
                                            }
                                          >
                                            Continue from {label(s)}
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                              </div>
                              <button
                                className="text-link law-info"
                                onClick={() => brief(m, stale)}
                              >
                                Download brief
                              </button>
                            </>
                          )}
                          <button
                            className="text-link law-info"
                            onClick={() => onSource(m)}
                          >
                            <Icon name="book" size={16} /> Source information{" "}
                            <Icon name="chevron" size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="research-options">
              <label>
                Reading guide{" "}
                <select
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as keyof typeof starters)
                  }
                >
                  <option value="English">English</option>
                  <option value="Hindi">हिन्दी</option>
                  <option value="Marathi">मराठी</option>
                </select>
              </label>
              <small>
                {passagesReady
                  ? "Local passage search"
                  : "Section & keyword search"}
                {language !== "English" &&
                  " · Selected topics only · Sources in English"}
              </small>
              {scope && (
                <div className="research-scope">
                  <strong>{label(scope)}</strong>
                  <button
                    className="text-link"
                    disabled={sending}
                    onClick={() => send("previous section")}
                  >
                    {scope.act === "COI"
                      ? "Previous article"
                      : "Previous section"}
                  </button>
                  <button
                    className="text-link"
                    disabled={sending}
                    onClick={() => send("next section")}
                  >
                    {scope.act === "COI" ? "Next article" : "Next section"}
                  </button>
                  <button
                    className="text-link"
                    disabled={sending}
                    onClick={() => send("explain this")}
                  >
                    Explain this
                  </button>
                  <button
                    className="text-link"
                    disabled={sending}
                    onClick={() => send("related judgments")}
                  >
                    Related judgments
                  </button>
                  <button
                    className="text-link"
                    onClick={() => setScope(undefined)}
                  >
                    Clear context
                  </button>
                </div>
              )}
            </div>
            <form
              className="composer"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const value = String(
                  new FormData(f).get("message") || "",
                ).trim();
                if (value) {
                  if (
                    (await send(value)) &&
                    String(new FormData(f).get("message")).trim() === value
                  )
                    f.reset();
                }
              }}
            >
              <label className="sr-only" htmlFor="message">
                Ask a legal question
              </label>
              <textarea
                id="message"
                name="message"
                placeholder={
                  scope
                    ? "Try “compare with Article 32”…"
                    : "Describe your legal question…"
                }
                rows={2}
                required
                maxLength={1500}
              />
              <button
                disabled={sending}
                aria-label="Send question"
                className="send"
                type="submit"
              >
                <Icon name="send" />
              </button>
            </form>
          </>
        )}
        <p className="chat-disclaimer">
          Research only. Read the full section and exceptions. Keep personal
          details out of searches.
        </p>
      </Panel>
    </div>
  );
}
type FollowUp = (data: {
  act: string;
  section: number | string;
  revision: string;
  question: string;
}) => Promise<string>;

function EvidenceForm({
  message,
  ask,
}: {
  message: ChatMessage;
  ask: FollowUp;
}) {
  const [question, setQuestion] = React.useState(
    message.question.slice(0, 350),
  );
  const [busy, setBusy] = React.useState(false);
  const [quote, setQuote] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const primary = message.sources[0];
  return (
    <form
      className="source-extract follow-up"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || !message.passage_revision || question.trim().length < 3)
          return;
        setBusy(true);
        setQuote("");
        setNotice("");
        try {
          const result = await ask({
            act: primary.act,
            section: primary.section,
            revision: message.passage_revision,
            question: question.trim(),
          });
          if (result) setQuote(result);
          else setNotice("No clear supporting text found. Check the full PDF.");
        } catch (error) {
          setNotice((error as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="follow-up">
        <strong>
          Ask about {primary.act} §{primary.section}
        </strong>
      </label>
      <textarea
        id="follow-up"
        rows={2}
        maxLength={350}
        value={question}
        disabled={busy}
        onChange={(event) => {
          setNotice("");
          setQuote("");
          setQuestion(event.target.value);
        }}
      />
      <Button
        kind="secondary"
        type="submit"
        disabled={busy || question.trim().length < 3}
      >
        {busy ? "Checking the passage…" : "Find supporting text"}
      </Button>
      <small>Local model · Follow-up questions are not saved.</small>
      <div role="status">
        {notice}
        {quote && (
          <>
            <strong>
              Selected extract · {primary.act} §{primary.section}
            </strong>
            <blockquote>{quote}</blockquote>
            <small>
              This is a partial extract. Verify the context in the linked PDF.
            </small>
          </>
        )}
      </div>
    </form>
  );
}

export function SourceContent({
  message,
  followUp,
}: {
  message: ChatMessage;
  followUp?: FollowUp;
}) {
  return (
    <>
      {message.sources.length ? (
        <>
          <p>
            {message.mode === "comparison"
              ? "Two exact references"
              : message.mode === "section"
                ? "Exact reference"
                : message.mode === "judgment"
                  ? "Selected Supreme Court decision"
                  : message.mode === "semantic"
                    ? "Ranked by meaning and keywords"
                    : "Ranked topic matches"}{" "}
            · Official sources
          </p>
          {message.sources.map((s, i) => (
            <section key={s.act + s.section} className="law-detail">
              <small className="muted">
                {message.mode === "comparison"
                  ? "Section " + (i + 1)
                  : i === 0
                    ? "Primary result"
                    : "Related section"}{" "}
                · Edition {s.edition}
              </small>
              <h3>{s.title}</h3>
              <Decisions source={s} />
              {s.excerpt && (
                <details className="source-extract">
                  <summary>{s.heading || "Read an extract"}</summary>
                  <blockquote>{s.excerpt}</blockquote>
                  <small>
                    Partial PDF extract · The link opens the section start.
                  </small>
                </details>
              )}
              <Reference source={s} />
              {i === 0 && followUp && message.passage_revision && (
                <EvidenceForm message={message} ask={followUp} />
              )}
            </section>
          ))}
          <Notice>
            Provision links open the starting page. Judgment links open the
            cited page. Notes cover selected topics only. Check the full text,
            exceptions and later amendments before relying on it.
          </Notice>
        </>
      ) : (
        <>
          <p>
            This search returned no citation. Include the Act abbreviation and
            section number, such as BNS 303.
          </p>
          <a
            className="source-link"
            href="https://indiacode.gov.in/"
            target="_blank"
            rel="noreferrer"
          >
            Search India Code{" "}
            <Icon name="external" size={16} />
          </a>
        </>
      )}
    </>
  );
}
