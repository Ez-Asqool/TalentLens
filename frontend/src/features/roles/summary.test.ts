import { describe, expect, it } from "vitest";
import { summarizeRoles } from "./summary";
import type { RoleSummary } from "./types";

function role(status: RoleSummary["status"], candidateCount: number): RoleSummary {
  return {
    id: `${status}-${candidateCount}`,
    title: "Role",
    createdAt: "2026-10-02T09:30:00Z",
    status,
    candidateCount,
    maxApplications: 50,
    applicationsLeft: null,
    publicToken: "token",
  };
}

describe("summarizeRoles (S2-B19)", () => {
  it("counts two Accepting, one Paused, one Full, and 7 candidates (S2-AC32)", () => {
    expect(
      summarizeRoles([role("accepting", 3), role("accepting", 0), role("disabled", 2), role("full", 2)]),
    ).toEqual({
      acceptingRoles: 2,
      pausedRoles: 1,
      fullRoles: 1,
      candidates: 7,
    });
  });

  it("counts a Full role in the Full card only and adds its candidates", () => {
    expect(summarizeRoles([role("full", 50), role("full", 25), role("disabled", 2)])).toEqual({
      acceptingRoles: 0,
      pausedRoles: 1,
      fullRoles: 2,
      candidates: 77,
    });
  });

  it("is all zeros for no roles", () => {
    expect(summarizeRoles([])).toEqual({ acceptingRoles: 0, pausedRoles: 0, fullRoles: 0, candidates: 0 });
  });
});
