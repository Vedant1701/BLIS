"use client";
import React from "react";
import { Badge, Button, Icon, Notice, Panel } from "@/shared/ui";
export type Citation = {
  act: string;
  section: number;
  title: string;
  page: number;
  edition: string;
  url: string;
  heading?: string;
  excerpt?: string;
};
export type Lookup = {
  answer: string;
  passage_revision?: string;
  sources: Citation[];
  mode: "section" | "keywords" | "hybrid" | "semantic" | "unmatched";
};
export type ChatMessage = Lookup & { question: string };
export const prompts = [
  "What is theft?",
  "How do I file an FIR?",
  "BSA Section 63",
];
function Reference({ source }: { source: Citation }) {
  return (
    <a
      className="law-reference"
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span>
        <b>
          {source.act} §{source.section}
        </b>{" "}
        · PDF p. {source.page}
      </span>
      <span>
        India Code <Icon name="external" size={14} />
      </span>
    </a>
  );
}
export function ChatScreen({
  messages,
  advocate = false,
  onSend,
  onClear,
  onSource,
}: {
  messages: ChatMessage[];
  advocate?: boolean;
  onSend: (q: string) => Promise<boolean>;
  onClear: () => void;
  onSource: (message: ChatMessage) => void;
}) {
  const scroll = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = scroll.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);
  return (
    <div className="chat-layout">
      <Panel className="chat-history">
        <div className="section-head">
          <h3>Conversations</h3>
          <Button kind="secondary" onClick={onClear}>
            <Icon name="plus" size={16} /> New
          </Button>
        </div>
        <div className="history-item">
          <Icon name="chat" size={18} />
          <div>
            <b>Current conversation</b>
            <small>{messages.length} messages sent</small>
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
            <small className="muted">BNS · BNSS · BSA</small>
          </div>
          <Badge tone="blue">India Code</Badge>
          <button
            className="btn secondary mobile-chat-new"
            onClick={onClear}
            aria-label="New conversation"
          >
            <Icon name="plus" size={16} /> New
          </button>
        </div>
        <div ref={scroll} className="chat-scroll" aria-live="polite">
          {!messages.length ? (
            <div className="chat-welcome">
              <div className="chat-orb">
                <Icon name="scale" size={38} />
              </div>
              <h2>How can BLIS help?</h2>
              <p>
                Search 1,059 sections by topic or Act and number. The index uses
                the 6 October 2025 editions.
              </p>
              <div className="prompt-list">
                {prompts.map((p) => (
                  <button key={p} onClick={() => onSend(p)}>
                    {p}
                    <Icon name="arrow" size={17} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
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
                        {m.mode === "section"
                          ? "Section lookup"
                          : m.mode === "semantic"
                            ? "Semantic match"
                            : m.sources.length
                              ? "Topic match"
                              : "No match"}
                      </Badge>
                    </div>
                    <p>{m.answer}</p>
                    {m.sources[0] && (
                      <>
                        <Reference source={m.sources[0]} />
                        <small className="muted">
                          Edition {m.sources[0].edition} · Check later
                          amendments
                        </small>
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
            ))
          )}
        </div>
        <form
          className="composer"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const value = String(new FormData(f).get("message") || "").trim();
            if (value) {
              if (
                (await onSend(value)) &&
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
            placeholder="Describe your legal question…"
            rows={2}
            required
            maxLength={1500}
          />
          <button aria-label="Send question" className="send" type="submit">
            <Icon name="send" />
          </button>
        </form>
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
  section: number;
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
            {message.mode === "section"
              ? "Exact section number"
              : message.mode === "semantic"
                ? "Ranked by meaning and keywords"
                : "Ranked topic matches"}{" "}
            · India Code
          </p>
          {message.sources.map((s, i) => (
            <section key={s.act + s.section} className="law-detail">
              <small className="muted">
                {i === 0 ? "Primary result" : "Related section"} · Edition{" "}
                {s.edition}
              </small>
              <h3>{s.title}</h3>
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
            The page link opens the start of the section. Notes cover selected
            topics only. Check the full text, exceptions and later amendments
            before relying on it.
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
            Search India Code <Icon name="external" size={16} />
          </a>
        </>
      )}
    </>
  );
}
