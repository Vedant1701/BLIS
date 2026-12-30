"use client";
import React, { useState } from "react";
import { Badge, Button, Empty, Heading, Panel } from "@/shared/ui";
import { roleLabels } from "@/config/navigation";
import { indianTime, type PortalProps } from "../workspace/portal";

const screens: Record<string, [string, string]> = {
  users: [
    "User management",
    "Disable an account to revoke all its sessions. Restoring access requires a new sign-in.",
  ],
  verification: [
    "Advocate verification",
    "Review access applications separately from public listings. Professional credentials require independent verification.",
  ],
  "legal-sources": [
    "Legal sources",
    "Track your review of each indexed edition. Flags do not change the text or certify its accuracy.",
  ],
  templates: [
    "Draft templates",
    "Choose which outlines appear for citizens and advocates on their next workspace load.",
  ],
  "audit-logs": [
    "Audit logs",
    "Latest 100 account, directory and catalogue events. Case files and private replies stay outside this log.",
  ],
};
type Row = {
  key: string;
  title: string;
  info: string;
  status: string;
  detail: string;
  controls?: React.ReactNode;
};
export function AdminScreen({
  page,
  portal,
  update,
  refresh,
  open,
}: PortalProps & {
  page: string;
  open: (title: string, body: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [title, description] = screens[page];
  function action(
    label: string,
    path: string,
    revision: number,
    active: boolean,
    confirm?: string,
  ) {
    return (
      <Button
        kind={active ? "primary" : "secondary"}
        onClick={() => {
          if (!confirm || window.confirm(confirm))
            void update(path, { revision, active }, "Changes saved");
        }}
      >
        {label}
      </Button>
    );
  }
  function records(): Row[] {
    switch (page) {
      case "users":
        return portal.accounts.map((a) => ({
          key: a.id,
          title: a.name,
          info: roleLabels[a.role] + " · " + a.email,
          status: a.enabled ? "Enabled" : "Disabled",
          detail: a.email + "\n" + roleLabels[a.role] + "\nAccount ID " + a.id,
          controls:
            a.role !== "admin" &&
            action(
              a.enabled ? "Disable" : "Restore",
              "accounts/" + a.id,
              a.revision,
              !a.enabled,
              a.enabled
                ? "Disable " + a.email + " and sign out all their sessions?"
                : undefined,
            ),
        }));
      case "verification":
        return [
          ...(portal.applications ?? []).map((a) => ({
            key: a.id,
            title: a.name,
            info: "Account application · " + a.email + " · " + a.profile.city,
            status: "Awaiting access",
            detail: [
              a.email,
              "Enrolment · " + a.enrollment,
              a.profile.practice,
              a.profile.city,
              "Check credentials independently before granting access.",
            ].join("\n"),
            controls: (
              <>
                {action(
                  "Approve access",
                  "applications/" + a.id,
                  a.revision,
                  true,
                  "Grant advocate access? The listing will remain private.",
                )}
                {action(
                  "Reject application",
                  "applications/" + a.id,
                  a.revision,
                  false,
                  "Decline this application?",
                )}
              </>
            ),
          })),
          ...portal.directory.map((d) => ({
            key: d.id,
            title: d.profile.name,
            info: d.profile.city + " · " + d.profile.practice,
            status: d.listing,
            detail: [
              d.profile.practice,
              d.profile.city,
              d.profile.summary,
              "Account ID " + d.id,
            ].join("\n"),
            controls: (
              <>
                {d.listing === "Pending" &&
                  action(
                    "Approve",
                    "reviews/" + d.id,
                    d.revision,
                    true,
                    "Publish this saved listing to signed-in citizens?",
                  )}
                {action(
                  d.listing === "Pending" ? "Reject" : "Revoke",
                  "reviews/" + d.id,
                  d.revision,
                  false,
                  "Remove this listing from review and the directory?",
                )}
              </>
            ),
          })),
        ];
      case "audit-logs":
        return portal.events.map((e) => ({
          key: String(e.id),
          title: e.action,
          info: e.name + " · " + indianTime(e.occurred),
          status: "#" + e.id,
          detail:
            "Actor · " +
            e.name +
            "\nTarget · " +
            e.target +
            "\n" +
            indianTime(e.occurred),
        }));
      case "legal-sources":
        return portal.sources.map((s) => ({
          key: s.key,
          title: s.name,
          info:
            (s.unit === "judgment"
              ? "Supreme Court"
              : s.sections + " " + (s.unit || "sections")) +
            " · " +
            s.edition,
          status: s.active ? "Reviewed" : "To review",
          detail:
            s.title +
            "\nEdition " +
            s.edition +
            "\n" +
            (s.pinpoint || s.sections + " indexed " + (s.unit || "sections")) +
            (s.updated ? "\nUpdated " + indianTime(s.updated) : ""),
          controls: (
            <>
              <a
                className="btn ghost"
                href={s.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                Open PDF
              </a>
              {action(
                s.active ? "Reopen" : "Mark reviewed",
                "catalogue/" + s.key,
                s.revision,
                !s.active,
              )}
            </>
          ),
        }));
      default:
        return portal.templates.map((t) => ({
          key: t.key,
          title: t.name,
          info: "Citizen and advocate drafting",
          status: t.active ? "Available" : "Hidden",
          detail:
            t.name +
            "\n" +
            (t.updated
              ? "Updated " + indianTime(t.updated)
              : "Initial version"),
          controls: action(
            t.active ? "Hide" : "Show",
            "catalogue/" + t.key,
            t.revision,
            !t.active,
          ),
        }));
    }
  }
  const all = records();
  const term = search.trim().toLowerCase();
  // A source code takes precedence over incidental text such as "rti" in "articles".
  const source =
    page === "legal-sources" && term
      ? all.find((row) => row.title.toLowerCase() === term)
      : undefined;
  const rows = source
    ? [source]
    : all.filter((row) =>
        [row.title, row.info, row.status, row.detail]
          .join(" ")
          .toLowerCase()
          .includes(term),
      );
  return (
    <>
      <Heading
        eyebrow="ADMINISTRATION"
        title={title}
        description={description}
      />
      <Panel>
        <div className="filter-row">
          <label>
            Filter records
            <input
              type="search"
              placeholder="Search this list"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <Button kind="secondary" onClick={refresh}>
            Refresh records
          </Button>
        </div>
        {!rows.length ? (
          <Empty
            title="No matching records"
            description="Clear the filter or refresh for new records."
          />
        ) : (
          rows.map((r) => (
            <div className="setting-row directory-row" key={r.key}>
              <div>
                <b>{r.title}</b>
                <p>{r.info}</p>
              </div>
              <Badge
                tone={
                  ["Enabled", "Available", "Approved", "Reviewed"].includes(
                    r.status,
                  )
                    ? "green"
                    : "neutral"
                }
              >
                {r.status}
              </Badge>
              <div className="button-row">
                <Button kind="ghost" onClick={() => open(r.title, r.detail)}>
                  View
                </Button>
                {r.controls}
              </div>
            </div>
          ))
        )}
      </Panel>
    </>
  );
}
