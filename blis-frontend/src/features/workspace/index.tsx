"use client";
import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Workspace } from "./workspace";
import { resolveRoute, routeHref } from "@/config/navigation";
import { api, ApiError, Snapshot, User } from "./api";
import { Icon } from "@/shared/ui";

function announce() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("blis-auth");
  channel.postMessage("session-changed");
  channel.close();
}

function Access({ signedIn }: { signedIn: () => void }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setNote("");
    try {
      if (signup) {
        await api("register", "POST", fields);
        (form.elements.namedItem("password") as HTMLInputElement).value = "";
        setSignup(false);
        setNote("Account created. Sign in to continue.");
      } else {
        await api("login", "POST", fields);
        announce();
        signedIn();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="gate">
      <section className="gate-card">
        <div className="gate-brand">
          <Icon name="scale" size={30} /> BLIS
        </div>
        <p className="eyebrow">BHARAT LEGAL INTELLIGENCE SYSTEM</p>
        <h1>{signup ? "Create a citizen account" : "Sign in to BLIS"}</h1>
        <form className="form" onSubmit={submit}>
          {signup && (
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                required
                pattern=".*\S.*"
                maxLength={80}
              />
            </label>
          )}
          <label key="email">
            Email
            <input
              type="email"
              name="email"
              required
              maxLength={254}
              autoComplete="username"
            />
          </label>
          <label key="password">
            Password
            <input
              type="password"
              name="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </label>
          {signup && (
            <small>
              Use 12–128 characters. Staff accounts are issued separately.
            </small>
          )}
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          {note && <p role="status">{note}</p>}
          <button className="btn primary" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Register" : "Sign in"}
          </button>
        </form>
        <button
          className="text-link"
          disabled={busy}
          onClick={() => {
            setSignup(!signup);
            setError("");
            setNote("");
          }}
        >
          {signup ? "Back to sign in" : "Create a citizen account"}
        </button>
        <p className="muted small">
          Academic preview · Use fictional cases only. Saved activity is stored
          in your account.
        </p>
      </section>
    </main>
  );
}

export function WorkspaceRouter({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const route = resolveRoute(path);
  const [session, setSession] = useState<Snapshot | null>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  function reload() {
    setSession(undefined);
    setError("");
    retry((n) => n + 1);
  }
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("blis-auth");
    channel.onmessage = reload;
    return () => channel.close();
  }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { user } = await api<{ user: User | null }>("session");
        if (!user) {
          if (active) setSession(null);
          return;
        }
        const data = await api<Snapshot>("workspace/" + user.role);
        if (active) setSession(data);
      } catch (e) {
        if (!active) return;
        if (e instanceof ApiError && e.status === 401) setSession(null);
        else setError((e as Error).message);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [attempt]);
  const role = session?.user.role;
  useEffect(() => {
    if (role && route && (route.role !== role || path === "/"))
      router.replace(routeHref(role, "dashboard"));
  }, [role, route?.role, path, router]);
  useEffect(() => {
    if (!session) return;
    const check = async () => {
      if (document.hidden) return;
      try {
        const current = await api<User>("me");
        if (
          current.id !== session.user.id ||
          current.role !== session.user.role
        )
          reload();
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) setSession(null);
      }
    };
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [session]);
  if (!route) return <>{children}</>;
  if (error)
    return (
      <main className="gate">
        <div className="gate-card">
          <p role="alert">{error}</p>
          <button className="btn primary" onClick={reload}>
            Retry
          </button>
        </div>
      </main>
    );
  if (session === null) return <Access signedIn={reload} />;
  if (!session || route.role !== role || path === "/")
    return <main className="gate">Opening BLIS…</main>;
  return (
    <Workspace
      key={session.user.id}
      initialRoute={route}
      navigate={(href) => router.push(href)}
      initial={session}
      expired={() => {
        announce();
        setSession(null);
        router.replace("/");
      }}
    />
  );
}
