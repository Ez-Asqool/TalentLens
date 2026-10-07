import { ROLE_NEARLY_FULL_REMAINING } from "@/lib/constants";
import type { RoleStatus, RoleSummary } from "./types";

export const ROLE_STATUS_WORDS: Record<RoleStatus, string> = {
  accepting: "Accepting",
  disabled: "Disabled",
  full: "Full",
};

// "Role status" in the specs Terms: Disabled takes priority over Full (S2-AC10).
export function getRoleStatus(role: RoleSummary): RoleStatus {
  if (!role.acceptingApplications) return "disabled";
  if (role.applicationCount >= role.maxApplications) return "full";
  return "accepting";
}

// The number for the "N left" note, or null when the note is not shown: only an Accepting role
// with ROLE_NEARLY_FULL_REMAINING or fewer applications left shows it (S2-B1, S2-AC27).
export function getApplicationsLeftNote(role: RoleSummary): number | null {
  if (getRoleStatus(role) !== "accepting") return null;
  const applicationsLeft = role.maxApplications - role.applicationCount;
  return applicationsLeft <= ROLE_NEARLY_FULL_REMAINING ? applicationsLeft : null;
}

// How full the counter bar is drawn, from 0 to 1. The count can exceed the maximum after the
// maximum is lowered (S2-E12), so it is capped.
export function getApplicationsFillRatio(role: RoleSummary): number {
  return Math.min(role.applicationCount / role.maxApplications, 1);
}
