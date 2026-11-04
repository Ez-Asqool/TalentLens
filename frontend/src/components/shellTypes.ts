// What the route layout hands the app shell (architecture section 10, "Shared interface"). The
// shell only draws: the data comes from the features through (recruiter)/layout.tsx, because
// shared code never imports a feature.

// Told apart by shape: a solid dot, two bars, a ring (UI-B2). "paused" is the API's `disabled`.
export type ShellRoleMark = "accepting" | "paused" | "full";

export type ShellRole = {
  id: string;
  title: string;
  mark: ShellRoleMark;
  // "Accepting", "Paused", or "Full": read by screen readers and shown in the rail tooltip.
  statusWord: string;
};

export type ShellRoles = { kind: "loading" } | { kind: "error" } | { kind: "loaded"; roles: ShellRole[] };

// The open role's versions, newest first; empty while they load or when they failed.
export type ShellVersion = { versionNumber: number; isCurrent: boolean };

export type ShellAccount = {
  email: string;
  fullName: string | null;
  logOut: () => void;
};
