import type { RoleSummary } from "./types";

export type RolesSummary = {
  acceptingRoles: number;
  pausedRoles: number;
  fullRoles: number;
  candidates: number;
};

// The four dashboard cards, counted from the roles list itself, never from another request
// (S2-B19, D-68). Paused is the API's `disabled` (D-67); the candidate count is S2-B16's.
export function summarizeRoles(roles: RoleSummary[]): RolesSummary {
  return {
    acceptingRoles: roles.filter((role) => role.status === "accepting").length,
    pausedRoles: roles.filter((role) => role.status === "disabled").length,
    fullRoles: roles.filter((role) => role.status === "full").length,
    candidates: roles.reduce((total, role) => total + role.candidateCount, 0),
  };
}
