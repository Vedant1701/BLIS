"use client";
import React, { useState } from "react";
import {
  Badge,
  Button,
  Empty,
  Heading,
  Icon,
  Notice,
  Panel,
} from "@/shared/ui";
import {
  indianTime,
  type Inquiry,
  type PortalProps,
  type Update,
} from "../workspace/portal";

function RequestCard({
  row,
  advocate,
  update,
}: {
  row: Inquiry;
  advocate: boolean;
  update: Update;
}) {
  const open = row.status === "Pending" || row.status === "Accepted";
  const pending = row.status === "Pending";
  const future = row.slot && new Date(row.slot).getTime() > Date.now();
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const change = (status: string) => {
    if (advocate && !reply.trim()) {
      setError("Enter a reply before changing the status.");
      return;
    }
    if (
      status === "Cancelled" &&
      !window.confirm("Cancel this inquiry or appointment?")
    )
      return;
    void update(
      "decisions/" + row.id,
      { status, revision: row.revision, ...(advocate ? { reply } : {}) },
      "Inquiry " + status.toLowerCase(),
    );
  };
  return (
    <Panel className="record">
      <div className="section-head">
        <div>
          <h3>{row.subject}</h3>
          <p className="muted">
            {row.name} · #{row.id}
            {!row.enabled && " · Account unavailable"}
          </p>
        </div>
        <Badge
          tone={
            row.status === "Accepted" ? "green" : pending ? "amber" : "neutral"
          }
        >
          {row.status}
        </Badge>
      </div>
      <p className="appointment">
        <Icon name="clock" size={16} />
        {row.slot ? indianTime(row.slot) : "Written inquiry"}
      </p>
      {row.reply && (
        <div className="record-text">
          <b>Latest advocate reply</b>
          <p>{row.reply}</p>
        </div>
      )}
      {open && advocate && (
        <div className="form">
          <label>
            Reply to citizen
            <textarea
              rows={2}
              value={reply}
              onChange={(e) => {
                setReply(e.target.value);
                setError("");
              }}
              maxLength={1000}
              placeholder="Suggest the next step or another time."
            />
          </label>
          {error && (
            <span className="error-text" role="alert">
              {error}
            </span>
          )}
          <div className="button-row">
            {pending ? (
              <>
                <Button
                  disabled={!row.enabled}
                  onClick={() => change("Accepted")}
                >
                  Accept
                </Button>
                <Button kind="secondary" onClick={() => change("Declined")}>
                  Decline
                </Button>
              </>
            ) : (
              <>
                <Button disabled={!!future} onClick={() => change("Completed")}>
                  Complete
                </Button>
                <Button kind="secondary" onClick={() => change("Cancelled")}>
                  Cancel appointment
                </Button>
              </>
            )}
          </div>
          {!pending && future && (
            <small>
              Completion becomes available after the start time. Refresh to
              update.
            </small>
          )}
        </div>
      )}
      {open && !advocate && (
        <Button kind="secondary" onClick={() => change("Cancelled")}>
          Cancel request
        </Button>
      )}
      {advocate &&
        (row.status === "Accepted" || row.status === "Completed") && (
          <details>
            <summary>Private client notes</summary>
            <form
              className="form"
              onSubmit={(e) => {
                e.preventDefault();
                void update(
                  "notes/" + row.id,
                  {
                    notes: new FormData(e.currentTarget).get("notes"),
                    revision: row.revision,
                  },
                  "Private notes saved",
                );
              }}
            >
              <label>
                Notes for this matter
                <textarea
                  name="notes"
                  rows={3}
                  defaultValue={row.notes}
                  maxLength={2000}
                />
              </label>
              <Button type="submit">Save notes</Button>
            </form>
          </details>
        )}
    </Panel>
  );
}

export function AdvocatesScreen({
  portal,
  update,
  refresh,
  advocate,
}: { advocate: boolean } & PortalProps) {
  const [city, setCity] = useState("");
  const [practice, setPractice] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState("");
  const [client, setClient] = useState("");
  const { directory, requests } = portal;
  const cities = Array.from(
    new Set(directory.map((x) => x.profile.city)),
  ).sort();
  const matches = directory.filter(
    ({ profile: p }) =>
      (!city || city === p.city) && (!practice || practice === p.practice),
  );
  const clients = new Map(
    requests
      .filter(
        (r) =>
          r.client && (r.status === "Accepted" || r.status === "Completed"),
      )
      .map((r) => [r.client!, r.name]),
  );
  const rows = requests.filter(
    (r) =>
      (!client || r.client === client) &&
      [r.name, r.subject, r.status]
        .join(" ")
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  return (
    <>
      <Heading
        eyebrow={advocate ? "PRACTICE" : "DIRECTORY"}
        title={advocate ? "Client inquiries" : "Find an advocate"}
        description={
          advocate
            ? "Respond to requests and keep a private note for each accepted matter."
            : "Search approved listings and request a written reply or a 30-minute appointment."
        }
      />
      {!advocate && (
        <>
          <Notice>
            Use fictional details. Your name, subject and requested time go to
            the selected advocate. Approval covers the listing only. BLIS does
            not check professional credentials.
          </Notice>
          <Panel>
            <div className="filter-row">
              <label>
                City
                <select value={city} onChange={(e) => setCity(e.target.value)}>
                  <option value="">All cities</option>
                  {cities.map((city) => (
                    <option key={city}>{city}</option>
                  ))}
                </select>
              </label>
              <label>
                Practice area
                <select
                  value={practice}
                  onChange={(e) => setPractice(e.target.value)}
                >
                  <option value="">All practice areas</option>
                  <option>Civil law</option>
                  <option>Consumer law</option>
                  <option>Family law</option>
                </select>
              </label>
              <Button
                kind="secondary"
                onClick={() => {
                  setCity("");
                  setPractice("");
                }}
              >
                Reset filters
              </Button>
              <Button kind="secondary" onClick={refresh}>
                Refresh directory
              </Button>
            </div>
          </Panel>
          {matches.length ? (
            <div className="two-col">
              {matches.map(({ id, profile, revision }) => (
                <Panel key={id} className="record">
                  <div className="section-head">
                    <h3>{profile.name}</h3>
                    <Badge tone="green">{profile.city}</Badge>
                  </div>
                  <p className="muted">{profile.practice}</p>
                  {profile.summary && (
                    <p className="record-text">{profile.summary}</p>
                  )}
                  {selected !== id ? (
                    <Button onClick={() => setSelected(id)}>New inquiry</Button>
                  ) : (
                    <form
                      className="form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const form = new FormData(e.currentTarget);
                        if (
                          await update(
                            "requests/" + id,
                            {
                              revision,
                              subject: form.get("subject"),
                              slot: form.get("slot") || null,
                            },
                            "Request sent",
                          )
                        )
                          setSelected("");
                      }}
                    >
                      <label>
                        Inquiry subject
                        <input
                          name="subject"
                          required
                          maxLength={100}
                          pattern=".*\S.*"
                          placeholder="Brief fictional topic"
                        />
                      </label>
                      <label>
                        Appointment time in India (optional)
                        <input name="slot" step={1800} type="datetime-local" />
                      </label>
                      <small>
                        Choose a future time on the hour or half hour in IST.
                        Leave blank for a written inquiry.
                      </small>
                      <div className="button-row">
                        <Button type="submit">Send request</Button>
                        <Button kind="ghost" onClick={() => setSelected("")}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  )}
                </Panel>
              ))}
            </div>
          ) : (
            <Empty
              title="No matching profiles"
              description="Try different filters or check back after an advocate is approved."
            />
          )}
        </>
      )}
      <Panel>
        <div className="section-head">
          <h3>{advocate ? "Inbox" : "My requests"}</h3>
          <Button kind="secondary" onClick={refresh}>
            Refresh requests
          </Button>
        </div>
        <div className="filter-row record-filters">
          <label>
            Filter records
            <input
              type="search"
              value={filter}
              placeholder="Name, subject or status"
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          {advocate && (
            <label>
              Client
              <select
                value={client}
                onChange={(e) => setClient(e.target.value)}
              >
                <option value="">All inquiries</option>
                {Array.from(clients, ([id, name]) => (
                  <option key={id} value={id}>
                    {name} · {id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </Panel>
      {rows.length ? (
        <div className="two-col">
          {rows.map((row) => (
            <RequestCard
              key={row.id + "-" + row.revision}
              row={row}
              advocate={advocate}
              update={update}
            />
          ))}
        </div>
      ) : (
        <Empty
          title="No matching records"
          description="Requests appear here after a citizen sends an inquiry."
        />
      )}
    </>
  );
}
