import type { Role } from "@/config/navigation";
import type { Profile } from "./api";

export type Listing = {
  listing: "Private" | "Pending" | "Approved" | "Rejected";
  revision: number;
};
export type Inquiry = {
  id: number;
  subject: string;
  name: string;
  enabled: boolean;
  slot: string | null;
  status: "Pending" | "Accepted" | "Declined" | "Cancelled" | "Completed";
  reply: string;
  revision: number;
  updated: string;
  client?: string;
  notes?: string;
};
export type Entry = {
  key: string;
  name: string;
  active: boolean;
  revision: number;
  updated: string | null;
};
export type Portal = {
  own?: Listing & { profile: Profile | null };
  requests: Inquiry[];
  directory: (Listing & { id: string; profile: Profile })[];
  applications?: {
    id: string;
    name: string;
    email: string;
    enrollment: string;
    profile: Profile;
    revision: number;
  }[];
  accounts: {
    id: string;
    role: Role;
    name: string;
    email: string;
    enabled: boolean;
    revision: number;
  }[];
  templates: Entry[];
  sources: (Entry & {
    sections: number;
    unit?: string;
    pinpoint?: string;
    title: string;
    edition: string;
    url: string;
  })[];
  events: {
    id: number;
    name: string;
    action: string;
    target: string;
    occurred: string;
  }[];
};
export type Update = (
  path: string,
  data: object,
  success: string,
) => Promise<boolean>;
export type PortalProps = {
  portal: Portal;
  update: Update;
  refresh: () => void;
};
export const indianTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }) + " IST";

export function notifications(role: Role, portal: Portal) {
  if (role === "admin") {
    const pending = portal.directory.filter(
      (r) => r.listing === "Pending",
    ).length;
    const open = portal.sources.filter((r) => !r.active).length;
    return [
      portal.applications?.length
        ? portal.applications.length +
          " account application(s) awaiting review."
        : "",
      pending && pending + " listing(s) awaiting review.",
      open && open + " source(s) awaiting review.",
    ]
      .filter(Boolean)
      .join("\n");
  }
  const lines = portal.requests
    .slice(0, 6)
    .map(
      (r) =>
        r.name +
        " · " +
        r.status +
        (r.slot ? " · " + indianTime(r.slot) : "") +
        " — " +
        r.subject,
    );
  if (portal.own && portal.own.listing !== "Private")
    lines.unshift("Directory listing · " + portal.own.listing);
  return lines.join("\n\n");
}
