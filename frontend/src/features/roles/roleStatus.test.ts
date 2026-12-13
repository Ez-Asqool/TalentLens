import { describe, expect, it } from "vitest";
import { ROLE_NEARLY_FULL_REMAINING } from "@/lib/constants";
import { applicationsBarTone, nearlyFullApplicationsLeft } from "./roleStatus";

const MAXIMUM = 50;

describe("applicationsBarTone (S2-B1, S2-B16)", () => {
  it("is neutral when applications are off, also when the role is at its maximum", () => {
    expect(applicationsBarTone("disabled", null)).toBe("muted");
  });

  it("is brass when the role is full or shows N left", () => {
    expect(applicationsBarTone("full", null)).toBe("brass");
    expect(applicationsBarTone("accepting", ROLE_NEARLY_FULL_REMAINING)).toBe("brass");
    expect(applicationsBarTone("accepting", 1)).toBe("brass");
  });

  it("is accent for an Accepting role with room left", () => {
    expect(applicationsBarTone("accepting", null)).toBe("accent");
  });
});

describe("nearlyFullApplicationsLeft (the backend's applications_left_note)", () => {
  it("gives N left for an Accepting role with ROLE_NEARLY_FULL_REMAINING or fewer left", () => {
    const atThreshold = MAXIMUM - ROLE_NEARLY_FULL_REMAINING;
    expect(nearlyFullApplicationsLeft("accepting", atThreshold, MAXIMUM)).toBe(ROLE_NEARLY_FULL_REMAINING);
    expect(nearlyFullApplicationsLeft("accepting", MAXIMUM - 1, MAXIMUM)).toBe(1);
  });

  it("gives nothing for a roomier role, a full one, or a paused one", () => {
    expect(nearlyFullApplicationsLeft("accepting", MAXIMUM - ROLE_NEARLY_FULL_REMAINING - 1, MAXIMUM)).toBeNull();
    expect(nearlyFullApplicationsLeft("full", MAXIMUM, MAXIMUM)).toBeNull();
    expect(nearlyFullApplicationsLeft("disabled", MAXIMUM - 1, MAXIMUM)).toBeNull();
  });

  it("gives the same tone on the role page as the dashboard rule for every count", () => {
    for (let count = 0; count <= MAXIMUM + 2; count += 1) {
      const status = count >= MAXIMUM ? "full" : "accepting";
      const left = MAXIMUM - count;
      // The role page's tone before the shared rule: brass at ROLE_NEARLY_FULL_REMAINING or fewer left.
      const previousRolePageTone = left <= ROLE_NEARLY_FULL_REMAINING ? "brass" : "accent";
      expect(applicationsBarTone(status, nearlyFullApplicationsLeft(status, count, MAXIMUM))).toBe(previousRolePageTone);
    }
  });
});
