import { describe, expect, it } from "vitest";
import { firstParam, loginPathFor, safeNextPath } from "./redirects";

describe("safeNextPath (S1-B3)", () => {
  it.each(["/roles", "/roles/abc", "/roles/abc/candidates?page=2&status=failed"])(
    "returns to the protected page %s",
    (path) => {
      expect(safeNextPath(path)).toBe(path);
    },
  );

  it.each([
    undefined,
    "",
    "roles",
    "//evil.example",
    "https://evil.example/roles",
    "javascript:alert(1)",
    "/\\evil.example",
  ])("falls back to the dashboard for %j, which is not a page of this app", (next) => {
    expect(safeNextPath(next)).toBe("/roles");
  });

  it.each(["/login", "/signup", "/login?next=/roles", "/signup#top"])(
    "never sends a user back to an auth page (%s)",
    (next) => {
      expect(safeNextPath(next)).toBe("/roles");
    },
  );

  // The page receives ?next= already decoded, so %09, %0a, and %0d arrive as real characters.
  it.each([
    ["/%09/evil.example", "/\t/evil.example"],
    ["/%0a/evil.example", "/\n/evil.example"],
    ["/%0d/evil.example", "/\r/evil.example"],
    ["/%00/evil.example", "/\u0000/evil.example"],
    ["/%7f/evil.example", "/\u007f/evil.example"],
    ["/%20/evil", "/ /evil"],
    ["//evil", "//evil"],
    ["/%5Cevil", "/\\evil"],
    ["https://evil", "https://evil"],
    ["javascript:alert(1)", "javascript:alert(1)"],
  ])("rejects ?next=%s (decoded %j), which could leave the site", (_encoded, decoded) => {
    expect(safeNextPath(decoded)).toBe("/roles");
  });

  it("returns the parsed path, query, and hash", () => {
    expect(safeNextPath("/roles?state=populated")).toBe("/roles?state=populated");
    expect(safeNextPath("/roles/abc?page=2#candidates")).toBe("/roles/abc?page=2#candidates");
  });
});

describe("loginPathFor", () => {
  it("keeps the page to return to (S1-AC7)", () => {
    expect(loginPathFor("/roles/abc?page=2")).toBe("/login?next=%2Froles%2Fabc%3Fpage%3D2");
  });

  it("adds the expired notice when asked (S1-E1)", () => {
    expect(loginPathFor("/roles/abc", { expired: true })).toBe(
      "/login?reason=expired&next=%2Froles%2Fabc",
    );
  });

  it("leaves out next for the dashboard, where login goes anyway", () => {
    expect(loginPathFor("/roles")).toBe("/login");
    expect(loginPathFor("/roles", { expired: true })).toBe("/login?reason=expired");
  });
});

describe("firstParam", () => {
  it("reads a single or repeated search parameter", () => {
    expect(firstParam("a")).toBe("a");
    expect(firstParam(["a", "b"])).toBe("a");
    expect(firstParam(undefined)).toBeUndefined();
  });
});
