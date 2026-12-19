"use client";
import React from "react";
import { Badge, Button, Icon, Notice, Panel } from "@/shared/ui";
export type ChatMessage = {
  question: string;
  answer: string;
  status: "demo" | "insufficient";
};
export const prompts = [
  "How do I find consumer rights information?",
  "Where can I read an official statute?",
  "What documents should I organize before a consultation?",
];
export function demoAnswer(question: string): ChatMessage {
  const q = question.toLowerCase();
  return {
    question,
    status: "insufficient",
    answer: q.includes("consumer")
      ? "For consumer-rights research, start with the official Consumer Protection Act, 2019, and locate the relevant provisions. Keep purchase records and correspondence organized. This demo cannot determine which provisions apply to your situation."
      : q.includes("statute")
        ? "India Code is a useful starting point for locating official Acts and rules. Check the title, amendment history and effective date before relying on a provision. This demo does not retrieve or verify statutory text."
        : "This prototype cannot retrieve or verify legal evidence yet. You can organize your documents, note the relevant dates and questions, and consult an appropriate qualified professional for case-specific guidance.",
  };
}
export function ChatScreen({
  messages,
  onSend,
  onClear,
  onSource,
}: {
  messages: ChatMessage[];
  onSend: (q: string) => Promise<boolean>;
  onClear: () => void;
  onSource: () => void;
}) {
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
          Questions are saved. Replies are generated from demo templates.
        </p>
      </Panel>
      <Panel className="chat-main">
        <div className="chat-top">
          <span className="icon-tile">
            <Icon name="spark" />
          </span>
          <div>
            <h3>BLIS legal assistant</h3>
            <small className="muted">
              Source-grounded workflow · demo mode
            </small>
          </div>
          <Badge tone="amber">Demo</Badge>
          <button
            className="btn secondary mobile-chat-new"
            onClick={onClear}
            aria-label="New conversation"
          >
            <Icon name="plus" size={16} /> New
          </button>
        </div>
        <div className="chat-scroll" aria-live="polite">
          {!messages.length ? (
            <div className="chat-welcome">
              <div className="chat-orb">
                <Icon name="scale" size={38} />
              </div>
              <h2>How can BLIS help?</h2>
              <p>
                Explore legal information in plain language. Try a sample
                question to see the proposed answer and evidence interface.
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
                      BLIS <Badge tone="amber">Evidence not verified</Badge>
                    </div>
                    <p>{m.answer}</p>
                    <button className="text-link" onClick={onSource}>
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
          Illustrative responses only. Do not enter real personal or
          confidential information.
        </p>
      </Panel>
    </div>
  );
}
export function SourceContent() {
  return (
    <>
      <Badge tone="amber">Not verified</Badge>
      <h3>Official legal sources</h3>
      <p>
        These are research starting points, not citations verified against a
        generated answer. Live retrieval is not connected.
      </p>
      <a
        className="source-link"
        href="https://www.indiacode.nic.in/"
        target="_blank"
        rel="noreferrer"
      >
        India Code <Icon name="external" size={16} />
      </a>
      <a
        className="source-link"
        href="https://www.sci.gov.in/"
        target="_blank"
        rel="noreferrer"
      >
        Supreme Court of India <Icon name="external" size={16} />
      </a>
      <Notice>Never rely on a demo response as legal advice.</Notice>
    </>
  );
}
