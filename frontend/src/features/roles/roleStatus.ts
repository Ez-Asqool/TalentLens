import { ROLE_NEARLY_FULL_REMAINING } from "@/lib/constants";
import type { RoleStatus } from "./types";

// The interface says "Paused"; the API and the database keep the value `disabled` (S2-B18, D-67).
export const ROLE_STATUS_WORDS: Record<RoleStatus, string> = {
  accepting: "Accepting",
  disabled: "Paused",
  full: "Full",
};

// Full is N >= max (S2-B9, S2-E12): the count can be above the maximum after it was lowered.
export function isAtMaximum(candidateCount: number, maxApplications: number): boolean {
  return candidateCount >= maxApplications;
}

// How full the counter bar is drawn, from 0 to 1, capped because the count can exceed the
// maximum (S2-E12).
export function applicationsFillRatio(candidateCount: number, maxApplications: number): number {
  return Math.min(candidateCount / maxApplications, 1);
}

export type ApplicationsBarTone = "muted" | "brass" | "accent";

// The colour of the counter bar on the dashboard and the role page: neutral when applications are
// off, brass when the role is full or shows "N left" (S2-B1), accent otherwise. It reads the
// status and the "N left" number the backend decides, so the two screens cannot disagree.
export function applicationsBarTone(status: RoleStatus, applicationsLeft: number | null): ApplicationsBarTone {
  if (status === "disabled") return "muted";
  if (status === "full" || applicationsLeft !== null) return "brass";
  return "accent";
}

// "N left" for the role page, whose answer does not carry it: the backend's rule for the dashboard
// (roles/service.py, applications_left_note), an Accepting role with ROLE_NEARLY_FULL_REMAINING or
// fewer left; null otherwise.
export function nearlyFullApplicationsLeft(
  status: RoleStatus,
  candidateCount: number,
  maxApplications: number,
): number | null {
  if (status !== "accepting") return null;
  const applicationsLeft = maxApplications - candidateCount;
  return applicationsLeft <= ROLE_NEARLY_FULL_REMAINING ? applicationsLeft : null;
}
