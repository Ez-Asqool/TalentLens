import type { RoleStatus } from "./types";

export const ROLE_STATUS_WORDS: Record<RoleStatus, string> = {
  accepting: "Accepting",
  disabled: "Disabled",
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
