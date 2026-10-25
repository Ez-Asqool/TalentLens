import { describe, expect, it } from "vitest";
import { evaluationHref, historyHref, parseVersionNumber, versionHref } from "./addresses";

describe("version number in the address (S6-E9)", () => {
  it.each([
    ["1", 1],
    ["4", 4],
    ["007", 7],
    ["2147483647", 2147483647],
  ])("accepts %s", (raw, expected) => {
    expect(parseVersionNumber(raw)).toBe(expected);
  });

  it.each(["0", "-1", "1.5", "2e3", "abc", "", " 2", "٣", "2147483648", "99999999999999999999999"])(
    "names no version for %j",
    (raw) => {
      expect(parseVersionNumber(raw)).toBeNull();
    },
  );
});

describe("History addresses", () => {
  it("builds the routes of screens 11, 12, and 13", () => {
    expect(historyHref("role-1")).toBe("/roles/role-1/history");
    expect(versionHref("role-1", 3)).toBe("/roles/role-1/history/3");
    expect(evaluationHref("role-1", "cand-1", "eval-1")).toBe("/roles/role-1/candidates/cand-1/evaluations/eval-1");
  });
});
