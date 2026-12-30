"use client";
import React from "react";
import { CodeInput, requestCode } from "../workspace/access";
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
import type { PortalProps } from "../workspace/portal";
export type Activity = {
  id: number;
  revision: number;
  hearing: string | null;
  body: string;
  title: string;
  kind: string;
  status: string;
};
export function ActivityList({
  items,
  onSelect,
  edit,
}: {
  items: Activity[];
  edit?: (item: Activity) => void;
  onSelect: (title: string, body: string) => void;
}) {
  return (
    <div className="activity-list">
      {items.map((x) => (
        <button
          key={x.id}
          className="activity-item"
          onClick={() =>
            edit && x.kind === "Case"
              ? edit(x)
              : onSelect(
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
            <small>
              {x.kind}
              {x.hearing && " · Hearing " + x.hearing}
            </small>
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
  change,
}: {
  change: (item: Activity, data?: object) => Promise<boolean>;
  items: Activity[];
  onSelect: (title: string, body: string) => void;
  onAdd: (title: string) => Promise<boolean>;
}) {
  const [current, edit] = React.useState<Activity | null>(null);
  return (
    <>
      <Heading
        eyebrow="WORKSPACE"
        title="Case workspace"
        description="Select a case to edit its notes, status and hearing date. Drafts open for reading."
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
              pattern=".*\S.*"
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
      {current && (
        <Panel>
          <h3>Edit case</h3>
          <form
            key={current.id}
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              if (
                await change(current, {
                  ...data,
                  hearing: data.hearing || null,
                  revision: current.revision,
                })
              )
                edit(null);
            }}
          >
            <label>
              Case title
              <input
                name="title"
                autoFocus
                required
                maxLength={100}
                pattern=".*\S.*"
                defaultValue={current.title}
              />
            </label>
            <div className="two-col">
              <label>
                Case status
                <select name="status" defaultValue={current.status}>
                  {[
                    "Open",
                    "On hold",
                    "Closed",
                    ...(current.status === "Saved" ? ["Saved"] : []),
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Hearing date
                <input
                  type="date"
                  name="hearing"
                  defaultValue={current.hearing || ""}
                />
              </label>
            </div>
            <label>
              Private case notes
              <textarea
                name="body"
                rows={4}
                maxLength={4000}
                defaultValue={current.body}
              />
            </label>
            <div className="button-row">
              <Button type="submit">Save changes</Button>
              <Button kind="secondary" onClick={() => edit(null)}>
                Cancel
              </Button>
              <Button
                kind="ghost"
                onClick={async () => {
                  if (
                    window.confirm(
                      "Permanently delete this case and its notes?",
                    ) &&
                    (await change(current))
                  )
                    edit(null);
                }}
              >
                Delete case
              </Button>
            </div>
          </form>
        </Panel>
      )}
      <Panel>
        <h3>Recent activity</h3>
        {items.length ? (
          <ActivityList edit={edit} items={items} onSelect={onSelect} />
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
  name,
  email,
  verified,
  rename,
  confirmCode,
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
  name: string;
  email: string;
  verified: boolean;
  rename: (name: string) => Promise<boolean>;
  confirmCode: (code: string) => Promise<boolean>;
}) {
  const [delivery, setDelivery] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  async function send() {
    setBusy(true);
    setError("");
    try {
      setDelivery(await requestCode(email, "verify"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        eyebrow="ACCOUNT"
        title="Settings"
        description="Manage your workspace preferences."
      />
      <Panel>
        <h3>Account profile</h3>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            void rename(String(new FormData(e.currentTarget).get("name")));
          }}
        >
          <label>
            Account name
            <input
              key={name}
              defaultValue={name}
              name="name"
              maxLength={80}
              required
            />
          </label>
          <button className="btn secondary">Save name</button>
        </form>
        <p className="record-text">
          {email} · {verified ? "Email verified" : "Email unverified"}
        </p>
        {!verified && (
          <>
            <button className="btn secondary" onClick={send} disabled={busy}>
              {delivery ? "Resend code" : "Send verification code"}
            </button>
            {error && <p role="alert">{error}</p>}
            {delivery && (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void confirmCode(
                    String(new FormData(e.currentTarget).get("code")),
                  );
                }}
              >
                <p role="status">{delivery}</p>
                <CodeInput />
                <button className="btn primary">Verify email</button>
              </form>
            )}
          </>
        )}
      </Panel>
      <Panel>
        <h3>Workspace preferences</h3>
        <div className="setting-row">
          <div>
            <b>Research language</b>
            <p>
              Hindi and Marathi guides cover selected topics. The workspace and
              source PDFs use English.
            </p>
          </div>
          <select
            aria-label="Preferred language"
            value={language}
            onChange={(e) => onLanguage(e.target.value)}
          >
            {[
              "English",
              "Hindi",
              "Marathi",
              ...(["Tamil", "Telugu", "Bengali"].includes(language)
                ? [language]
                : []),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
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
            Remove your cases, drafts, saved citations and chat history. Shared
            inquiries and appointments stay in the inbox.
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
  portal,
  update,
  refresh,
  name,
  onSave,
}: PortalProps & {
  name: string;
  onSave: (data: object) => void;
}) {
  const { profile, listing, revision } = portal.own!;
  const active = listing === "Private" || listing === "Rejected";
  return (
    <>
      <Heading
        eyebrow="PROFESSIONAL ACCOUNT"
        title="Professional profile"
        description="Save privately, then request directory review. Editing a listing removes it from the directory."
      />
      <Panel>
        <form
          key={JSON.stringify(profile)}
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave({
              ...Object.fromEntries(new FormData(e.currentTarget)),
              revision,
            });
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
      <Panel>
        <div className="section-head">
          <h3>Directory listing</h3>
          <Badge tone={listing === "Approved" ? "green" : "blue"}>
            {listing}
          </Badge>
        </div>
        <p className="muted">
          Review shares the saved display name, city, practice and summary with
          administrators. Approved details appear to signed-in citizens.
        </p>
        <div className="button-row">
          <Button
            disabled={!profile}
            onClick={() =>
              update(
                "listing",
                { active, revision },
                active ? "Review requested" : "Listing withdrawn",
              )
            }
          >
            {active ? "Request review" : "Withdraw listing"}
          </Button>
          <Button kind="secondary" onClick={refresh}>
            Refresh status
          </Button>
        </div>
      </Panel>
      <Notice>
        Directory review checks the listing only. Use fictional data and omit
        identity or registration numbers.
      </Notice>
    </>
  );
}
