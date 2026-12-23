"use client";
import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Workspace } from "./workspace";
import { resolveRoute, routeHref } from "@/config/navigation";
import { api, ApiError, Snapshot, User } from "./api";
import { Access } from "./access";

function announce() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("blis-auth");
  channel.postMessage("session-changed");
  channel.close();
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
  if (session === null)
    return (
      <Access
        initial={route.role}
        signedIn={() => {
          announce();
          reload();
        }}
      />
    );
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
