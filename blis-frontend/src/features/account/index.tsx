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
} from "@/shared/ui";
import { Role, roleLabels } from "@/config/navigation";
import type { Profile } from "../workspace/api";
export type Activity = {
  body: string;
  title: string;
  kind: string;
  status: string;
};
export function ActivityList({
  items,
  onSelect,
}: {
  items: Activity[];
  onSelect: (title: string, body: string) => void;
}) {
  return (
    <div className="activity-list">
      {items.map((x, i) => (
        <button
          key={i}
          className="activity-item"
          onClick={() =>
            onSelect(
              x.title,
              x.body ||
                "Saved case title. Court synchronization is unavailable.",
            )
          }
        >
          <span className="icon-tile small-tile">
            <Icon name={x.kind.includes("Draft") ? "file" : "chat"} size={18} />
          </span>
          <div>
            <b>{x.title}</b>
            <small>{x.kind}</small>
          </div>
          <Badge>{x.status}</Badge>
          <Icon name="chevron" size={17} />
        </button>
      ))}
    </div>
  );
}
export function CasesScreen({
  items,
  onSelect,
  onAdd,
}: {
  items: Activity[];
  onSelect: (title: string, body: string) => void;
  onAdd: (title: string) => Promise<boolean>;
}) {
  return (
    <>
      <Heading
        eyebrow="WORKSPACE"
        title="Case workspace"
        description="Organize sample matters, conversations and draft activity."
      />
      <Panel>
        <form
          className="search-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const value = String(new FormData(f).get("title")).trim();
            if (value) {
              if (
                (await onAdd(value)) &&
                String(new FormData(f).get("title")).trim() === value
              )
                f.reset();
            }
          }}
        >
          <div className="search-input">
            <Icon name="folder" />
            <input
              name="title"
              required
              maxLength={100}
              aria-label="New case title"
              placeholder="Add a fictional case title"
            />
          </div>
          <Button type="submit">
            <Icon name="plus" size={17} /> Add case
          </Button>
        </form>
      </Panel>
      <Panel>
        <h3>Recent activity</h3>
        {items.length ? (
          <ActivityList items={items} onSelect={onSelect} />
        ) : (
          <Empty
            title="No activity"
            description="Create a sample case to start."
          />
        )}
      </Panel>
      <Notice>
        Cases are saved in your account. Court status and hearing
        synchronization are not connected.
      </Notice>
    </>
  );
}
export function SettingsScreen({
  role,
  language,
  theme,
  onLanguage,
  onTheme,
  onReset,
}: {
  role: Role;
  language: string;
  theme: boolean;
  onLanguage: (x: string) => void;
  onTheme: (x: boolean) => void;
  onReset: () => void;
}) {
  return (
    <>
      <Heading
        eyebrow="ACCOUNT"
        title="Settings"
        description="Manage your workspace preferences."
      />
      <Panel>
        <h3>Workspace preferences</h3>
        <div className="setting-row">
          <div>
            <b>Interface language</b>
            <p>English is implemented; other languages are planned.</p>
          </div>
          <select
            aria-label="Preferred language"
            value={language}
            onChange={(e) => onLanguage(e.target.value)}
          >
            {["English", "Hindi", "Marathi", "Tamil", "Telugu", "Bengali"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        </div>
        <div className="setting-row">
          <div>
            <b>Dark appearance</b>
            <p>Switch the workspace color theme.</p>
          </div>
          <button
            className={"switch " + (theme ? "on" : "")}
            role="switch"
            aria-label="Dark appearance"
            aria-checked={theme}
            onClick={() => onTheme(!theme)}
          >
            <span />
          </button>
        </div>
        <div className="setting-row">
          <div>
            <b>Current role</b>
            <p>Your role is assigned by the server.</p>
          </div>
          <Badge tone="blue">{roleLabels[role]}</Badge>
        </div>
      </Panel>
      {role !== "admin" && (
        <Panel>
          <h3>Saved history</h3>
          <p className="muted">
            Permanently remove your cases, saved drafts and chat history.
          </p>
          <Button kind="secondary" onClick={onReset}>
            Clear saved history
          </Button>
        </Panel>
      )}
    </>
  );
}
export function ProfileScreen({
  profile,
  name,
  onSave,
}: {
  profile: Profile | null;
  name: string;
  onSave: (data: Record<string, FormDataEntryValue>) => void;
}) {
  return (
    <>
      <Heading
        eyebrow="PROFESSIONAL ACCOUNT"
        title="Professional profile"
        description="Edit your private professional details."
      />
      <Panel>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          <label>
            Display name
            <input
              name="name"
              maxLength={80}
              defaultValue={profile?.name ?? name}
              required
            />
          </label>
          <label>
            Practice area
            <select name="practice" defaultValue={profile?.practice}>
              <option>Civil law</option>
              <option>Consumer law</option>
              <option>Family law</option>
            </select>
          </label>
          <label>
            City
            <input
              name="city"
              maxLength={80}
              defaultValue={profile?.city ?? ""}
              required
            />
          </label>
          <label>
            Profile summary
            <textarea
              rows={4}
              name="summary"
              maxLength={1000}
              defaultValue={profile?.summary ?? ""}
            />
          </label>
          <Button type="submit">Save profile</Button>
        </form>
      </Panel>
      <Notice>
        Your profile is private. Credential verification is unavailable. Do not
        enter actual registration or identity numbers.
      </Notice>
    </>
  );
}
const tables: Record<
  string,
  { title: string; description: string; columns: string[]; rows: string[][] }
> = {
  users: {
    title: "User management",
    description: "Inspect the proposed user and role management interface.",
    columns: ["Account", "Role", "Status"],
    rows: [
      ["Sample citizen", "Citizen", "Demo"],
      ["Sample advocate", "Advocate", "Demo"],
      ["Sample admin", "Administrator", "Demo"],
    ],
  },
  verification: {
    title: "Advocate verification",
    description: "Preview the credential review queue.",
    columns: ["Applicant", "Practice area", "Status"],
    rows: [
      ["Sample applicant A", "Civil law", "Pending"],
      ["Sample applicant B", "Consumer law", "Pending"],
    ],
  },
  "legal-sources": {
    title: "Legal sources",
    description: "Review indexed editions and planned sources.",
    columns: ["Source", "Category", "Status"],
    rows: [
      ["India Code", "BNS, BNSS and BSA", "Indexed · 6 Oct 2025"],
      ["Supreme Court of India", "Judgments", "Not connected"],
      ["Official gazettes", "Updates", "Not connected"],
    ],
  },
  templates: {
    title: "Draft templates",
    description: "Review the proposed outline catalog.",
    columns: ["Template", "Category", "Status"],
    rows: [
      ["Consumer complaint outline", "Consumer", "Sample"],
      ["RTI application outline", "Information", "Sample"],
      ["Legal notice outline", "General", "Sample"],
    ],
  },
  "audit-logs": {
    title: "Audit logs",
    description: "Inspect the layout for auditable system activity.",
    columns: ["Event", "Actor", "Status"],
    rows: [
      ["Demo workspace initialized", "System", "Example"],
      ["Sample query created", "Citizen", "Example"],
    ],
  },
  inquiries: {
    title: "Client inquiries",
    description: "Preview the professional inquiry inbox.",
    columns: ["Inquiry", "Topic", "Status"],
    rows: [
      ["Sample inquiry A", "Consumer", "Example"],
      ["Sample inquiry B", "Civil", "Example"],
    ],
  },
};
export class TableScreen extends React.Component<
  { page: string; onSelect: (title: string, body: string) => void },
  { search: string }
> {
  state = { search: "" };
  render() {
    const data = tables[this.props.page];
    const rows = data.rows.filter((r) =>
      r.join(" ").toLowerCase().includes(this.state.search.toLowerCase()),
    );
    return (
      <>
        <Heading
          eyebrow="WORKSPACE"
          title={data.title}
          description={data.description}
        />
        <Panel>
          <div className="search-input">
            <Icon name="search" />
            <input
              aria-label="Filter records"
              placeholder="Filter sample records…"
              value={this.state.search}
              onChange={(e) => this.setState({ search: e.target.value })}
            />
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {data.columns.map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((v, j) => (
                      <td key={j}>
                        {j === r.length - 1 ? <Badge>{v}</Badge> : v}
                      </td>
                    ))}
                    <td>
                      <button
                        className="text-link"
                        onClick={() =>
                          this.props.onSelect(
                            r[0],
                            r.slice(1).join(" · ") +
                              " — example record, no live data.",
                          )
                        }
                      >
                        View <Icon name="chevron" size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && (
            <Empty
              title="No matching records"
              description="Try another search."
            />
          )}
        </Panel>
        <Notice>
          All entries are illustrative. No privileged administrative or
          verification operations are available.
        </Notice>
      </>
    );
  }
}
