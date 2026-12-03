import { describe, expect, it } from "vitest";
import { ApiError, SessionExpiredError, isNotFound } from "./errors";

describe("isNotFound (S1-B6)", () => {
  it("is true for a not-found answer and for a closed public link", () => {
    expect(isNotFound(new ApiError("not_found", [], "not_found"))).toBe(true);
    expect(isNotFound(new ApiError("not_found", [], "role_closed"))).toBe(true);
  });

  it.each([
    ["another API error", new ApiError("validation_failed")],
    ["a network failure", new ApiError("network")],
    ["an expired session", new SessionExpiredError()],
    ["a plain error", new Error("not_found")],
    ["a value that is no error", "not_found"],
  ])("is false for %s", (_case, error) => {
    expect(isNotFound(error)).toBe(false);
  });
});
