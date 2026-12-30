import React from "react";
import type { Citation } from "./index";
import { Icon } from "@/shared/ui";

export type Scope = { act: string; section: string | number; revision: string };
type Identifier = Pick<Scope, "act" | "section">;
export type Topic = {
  key: string;
  title: string;
  tags: string;
  cases: string[];
};
export type Decision = {
  title: string;
  edition: string;
  page: number;
  pinpoint: string;
  docket: string;
  note: string;
  url: string;
};
export type Shelf = { bookmarks: Scope[]; topics: Topic[] };
export type Change = (item: Scope, remove: boolean) => Promise<boolean>;
export function label(item: Identifier) {
  return item.act === "COI"
    ? "Article " + item.section
    : item.act + " §" + item.section;
}
export function reference(key: string) {
  const [act, section] = key.split(":");
  return { act, section };
}
export function identifier(s: Identifier) {
  return s.act + ":" + s.section;
}
export function query(s: Identifier) {
  return (s.act === "COI" ? "Article" : s.act) + " " + s.section;
}
export function Decisions({ source }: { source: Citation }) {
  return source.decisions?.map((d) => (
    <div className="judgment-card" key={d.docket}>
      <small>SUPREME COURT OF INDIA · {d.edition}</small>
      <h4>{d.title}</h4>
      <small>
        {d.docket} · {d.pinpoint}
      </small>
      <p>{d.note}</p>
      <a href={d.url} target="_blank" rel="noopener noreferrer">
        Read judgment · PDF p. {d.page} <Icon name="external" size={14} />
      </a>
    </div>
  ));
}

export function Library({
  saved,
  bookmarks,
  topics,
  open,
  change,
  revision,
  busy,
}: Shelf & {
  saved: boolean;
  open: (q: string) => void;
  change: Change;
  revision?: string;
  busy: boolean;
}) {
  const [term, setTerm] = React.useState("");
  const [filter, setFilter] = React.useState("all");
  const find = term.trim().toLowerCase();
  const visible = topics.filter(
    (t) =>
      (filter === "all" ||
        (filter === "court"
          ? t.cases.length > 0
          : t.key.startsWith(filter + ":"))) &&
      (
        query(reference(t.key)) +
        " " +
        t.key +
        " " +
        t.title +
        " " +
        t.tags +
        " " +
        t.cases.join(" ")
      )
        .toLowerCase()
        .includes(find),
  );
  if (saved)
    return (
      <div className="library-pane">
        <h3>Saved citations</h3>
        <p className="muted small">
          Only provision identifiers and the index version are saved here.
          Reopen one to check the current edition. Clearing chat leaves this
          list intact.
        </p>
        {!bookmarks.length && (
          <p>Use “Save citation” on a result to start your list.</p>
        )}
        {bookmarks.map((item) => (
          <div key={identifier(item)} className="library-row">
            <button disabled={busy} onClick={() => open(query(item))}>
              <b>{label(item)}</b>{" "}
              {topics.find((t) => t.key === identifier(item))?.title}
              {item.revision !== revision && <small> · Earlier edition</small>}
            </button>
            <button
              disabled={busy}
              aria-label={"Remove " + label(item)}
              onClick={() => change(item, true)}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    );
  return (
    <div className="library-pane">
      <h3>Explore sources</h3>
      <p className="muted small">
        Browse guided topics or select a Supreme Court decision. For other
        provisions, use Ask with an exact reference.
      </p>
      <div className="library-filters">
        <input
          type="search"
          aria-label="Search guided topics"
          value={term}
          placeholder="Try privacy, legal aid, शिक्षा…"
          onChange={(e) => setTerm(e.target.value)}
        />
        <select
          aria-label="Source collection"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All topics</option>
          <option value="COI">Constitution</option>
          <option value="LSA">Legal aid</option>
          <option value="RTE">Education</option>
          <option value="court">Supreme Court</option>
        </select>
      </div>
      <small className="muted" role="status">
        {visible.length} {visible.length === 1 ? "topic" : "topics"}
      </small>
      {!visible.length && (
        <p>
          No matching guide. Clear the filter or use an exact article number in
          Ask.
        </p>
      )}
      {visible.map((t) => (
        <div className="library-entry" key={t.key}>
          <button disabled={busy} onClick={() => open(query(reference(t.key)))}>
            <b>{label(reference(t.key))}</b> <span>{t.title}</span>
            <Icon name="arrow" size={16} />
          </button>
          {t.cases.map((c) => (
            <button
              disabled={busy}
              className="decision-link"
              key={c}
              onClick={() => open(c)}
            >
              <Icon name="scale" size={15} />
              {c}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
