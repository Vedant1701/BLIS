import type { Role } from "@/config/navigation";
import type { Activity } from "@/features/account";

export type Profile = {
  name: string;
  city: string;
  practice: string;
  summary: string;
};
export type User = {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  role: Role;
  dark: boolean;
  language: string;
  profile: Profile | null;
};
export type Snapshot = import("@/features/legal-chat/Library").Shelf & {
  portal: import("./portal").Portal;
  researchRevision?: string;
  passagesReady?: boolean;
  evidenceReady?: boolean;
  user: User;
  activity: Activity[];
  messages: import("@/features/legal-chat").ChatMessage[];
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
  account?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/" + path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "X-BLIS": "1",
        ...(account ? { "X-Account": account } : {}),
        ...(data ? { "Content-Type": "application/json" } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(path.endsWith("/evidence") ? 60000 : 15000),
    });
  } catch {
    throw new ApiError(
      0,
      "Cannot reach BLIS. Check your connection and try again.",
    );
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw new ApiError(
      response.status,
      typeof result?.detail === "string"
        ? result.detail
        : "Service unavailable. Please retry.",
    );
  return result;
}
