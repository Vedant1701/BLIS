"use client";
import React, { useState } from "react";
import { type Role, roleLabels } from "@/config/navigation";
import { Icon } from "@/shared/ui";
import { api } from "./api";

type Mode = "login" | "signup" | "reset";
const help = {
  citizen: "Research laws, organise cases and contact an advocate.",
  advocate:
    "Manage inquiries and private client notes. New applicants need administrator approval.",
  admin:
    "Review applications and manage access. Only provisioned administrators can sign in.",
};

export async function requestCode(email: string, purpose: string) {
  const { demo } = await api<{ demo: boolean }>("code", "POST", {
    email,
    purpose,
  });
  return demo
    ? "Local demo · Find the latest code in the backend terminal. It expires in 10 minutes."
    : "Check your email for the latest code. It expires in 10 minutes.";
}

export function CodeInput() {
  return (
    <label>
      Confirmation code
      <input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{8}"
        required
        maxLength={8}
        placeholder="8 digits"
      />
    </label>
  );
}

export function Access({
  initial,
  signedIn,
}: {
  initial: Role;
  signedIn: () => void;
}) {
  const [portal, setPortal] = useState<Role>(initial);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [sent, setSent] = useState(false);
  const signup = mode === "signup";
  const login = mode === "login";
  const applying = signup && portal === "advocate";
  const create =
    portal === "citizen"
      ? "Create a citizen account"
      : "Apply for advocate access";
  function change(next: Mode, message = "") {
    setMode(next);
    setError("");
    setNote(message);
    setSent(false);
  }
  async function send() {
    const message = await requestCode(email, signup ? portal : "reset");
    setNote(message);
    setSent(true);
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      if (login) {
        await api("login", "POST", { ...fields, portal });
        signedIn();
      } else if (!sent) {
        await send();
      } else if (signup) {
        await api(applying ? "apply" : "register", "POST", fields);
        change(
          "login",
          applying
            ? "Application submitted. Sign in after an administrator approves it."
            : "Account created. Sign in to continue.",
        );
      } else {
        await api("reset", "POST", fields);
        change(
          "login",
          "If this account is active, its password has been reset. Sign in again.",
        );
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="gate">
      <section className="gate-card access-card">
        <div className="gate-brand">
          <Icon name="scale" size={30} /> BLIS
        </div>
        <div>
          <p className="eyebrow">BHARAT LEGAL INTELLIGENCE SYSTEM</p>
          <h1>
            {login
              ? "Sign in to BLIS"
              : signup
                ? create
                : "Reset your password"}
          </h1>
        </div>
        <div className="portal-switch" role="group" aria-label="Choose portal">
          {(["citizen", "advocate", "admin"] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={r === portal}
              disabled={busy}
              onClick={() => {
                if (r !== portal) {
                  setEmail("");
                  setPortal(r);
                  change("login");
                }
              }}
            >
              <Icon
                name={
                  r === "admin"
                    ? "shield"
                    : r === "advocate"
                      ? "scale"
                      : "users"
                }
                size={20}
              />
              {roleLabels[r]}
            </button>
          ))}
        </div>
        <p className="muted small">
          {mode === "reset"
            ? "Enter your account email. Resetting the password signs out all sessions."
            : help[portal]}
        </p>
        <form key={portal + mode} className="form" onSubmit={submit}>
          <label>
            Email
            <input
              type="email"
              name="email"
              required
              maxLength={254}
              autoComplete="username"
              readOnly={sent || busy}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {note && (
            <p role="status" className="access-note">
              {note}
            </p>
          )}
          {sent && (
            <>
              <CodeInput key={generation} />
              <div className="access-links">
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                      await send();
                      setGeneration((n) => n + 1);
                    } catch (err) {
                      setError((err as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  disabled={busy}
                  className="text-link"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="text-link"
                  onClick={() => change(mode)}
                >
                  Change email
                </button>
              </div>
              {signup && (
                <label>
                  Full name
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    maxLength={80}
                  />
                </label>
              )}
              {applying && (
                <>
                  <label>
                    Bar Council enrolment number
                    <input
                      name="enrollment"
                      required
                      maxLength={80}
                      placeholder="Fictional number for demo"
                    />
                  </label>
                  <label>
                    City
                    <input name="city" required maxLength={80} />
                  </label>
                  <label>
                    Practice area
                    <select name="practice">
                      <option>Civil law</option>
                      <option>Consumer law</option>
                      <option>Family law</option>
                    </select>
                  </label>
                  <small>
                    Only administrators review your application. Your listing
                    stays private until you request publication.
                  </small>
                </>
              )}
            </>
          )}
          {(login || sent) && (
            <label>
              {mode === "reset" ? "New password" : "Password"}
              <input
                type="password"
                name="password"
                autoComplete={login ? "current-password" : "new-password"}
                required
                minLength={12}
                maxLength={128}
              />
            </label>
          )}
          {sent && <small>Use 12–128 characters for your password.</small>}
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy
              ? "Please wait…"
              : login
                ? "Sign in"
                : !sent
                  ? "Send code"
                  : applying
                    ? "Submit application"
                    : signup
                      ? "Register"
                      : "Reset password"}
          </button>
        </form>
        <div className="access-links">
          {login && portal !== "admin" && (
            <button
              className="text-link"
              disabled={busy}
              onClick={() => change("signup")}
            >
              {create}
            </button>
          )}
          <button
            className="text-link"
            disabled={busy}
            onClick={() => change(login ? "reset" : "login")}
          >
            {login ? "Forgot password?" : "Back to sign in"}
          </button>
        </div>
        <small className="muted">
          Academic preview · Use fictional records only.
        </small>
      </section>
    </main>
  );
}
