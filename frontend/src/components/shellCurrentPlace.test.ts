import { describe, expect, it } from "vitest";
import { currentMarkFor, openRoleIdFrom } from "./shellCurrentPlace";

const LISTED = [12, 11, 10, 9, 8];

// One case per row of UI-B5 (D-71), plus the owner's reading for a version that is not listed.
describe("currentMarkFor (UI-B5, UI-AC6)", () => {
  it.each([
    ["the dashboard marks Roles", "/roles", { key: "roles", value: "page" }],
    ["Create role marks New role", "/roles/new", { key: "new-role", value: "page" }],
    ["Edit role marks the role as true", "/roles/r1/edit", { key: "role:r1", value: "true" }],
    ["the role page marks the role as the page", "/roles/r1", { key: "role:r1", value: "page" }],
    ["the candidate list marks Candidates as the page", "/roles/r1/candidates", { key: "candidates", value: "page" }],
    ["Candidate details marks Candidates as true", "/roles/r1/candidates/c1", { key: "candidates", value: "true" }],
    [
      "the evaluation page marks Candidates as true",
      "/roles/r1/candidates/c1/evaluations/e1",
      { key: "candidates", value: "true" },
    ],
    ["History marks History as the page", "/roles/r1/history", { key: "history", value: "page" }],
    ["Version details marks that version", "/roles/r1/history/10", { key: "version:10", value: "page" }],
  ])("%s", (_case, pathname, expected) => {
    expect(currentMarkFor(pathname, LISTED)).toEqual(expected);
  });

  it("marks History as true when the version is not listed (older than the newest five)", () => {
    expect(currentMarkFor("/roles/r1/history/3", LISTED)).toEqual({ key: "history", value: "true" });
  });

  it("marks History as true on the rail, where no version is listed", () => {
    expect(currentMarkFor("/roles/r1/history/10", [])).toEqual({ key: "history", value: "true" });
  });

  it.each(["/", "/roles/r1/somewhere", "/roles/r1/history/abc", "/roles/r1/history/0", "/roles/new/extra", "/roles/r1/candidates/c1/files"])(
    "marks nothing for an address that is no page of the sidebar: %s",
    (pathname) => {
      expect(currentMarkFor(pathname, LISTED)).toBeNull();
    },
  );
});

describe("openRoleIdFrom (UI-B2)", () => {
  it("opens the role the address is under", () => {
    expect(openRoleIdFrom("/roles/r1")).toBe("r1");
    expect(openRoleIdFrom("/roles/r1/candidates/c1")).toBe("r1");
    expect(openRoleIdFrom("/roles/r1/history/2")).toBe("r1");
  });

  it("opens no role on the dashboard and on Create role", () => {
    expect(openRoleIdFrom("/roles")).toBeNull();
    expect(openRoleIdFrom("/roles/new")).toBeNull();
  });
});
