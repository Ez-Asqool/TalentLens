import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
} from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { authFailureFrom } from "./authErrors";

describe("authFailureFrom", () => {
  it("maps wrong credentials to the one generic failure (S1-AC6, S1-E4)", () => {
    // Supabase answers an unknown email and a wrong password the same way.
    const error = new AuthApiError("Invalid login credentials", 400, "invalid_credentials");
    expect(authFailureFrom(error)).toEqual({ kind: "invalidCredentials" });
  });

  it.each(["user_already_exists", "email_exists"])(
    "maps %s to the existing-account failure (S1-AC5, S1-E3)",
    (code) => {
      const error = new AuthApiError("User already registered", 422, code);
      expect(authFailureFrom(error)).toEqual({ kind: "emailExists" });
    },
  );

  it("maps HTTP 429 and the rate limit codes to rate limited (S1-E5, S1-E11)", () => {
    expect(authFailureFrom(new AuthApiError("Too many", 429, undefined))).toEqual({
      kind: "rateLimited",
    });
    expect(
      authFailureFrom(new AuthApiError("Rate limit", 400, "over_request_rate_limit")),
    ).toEqual({ kind: "rateLimited" });
  });

  it("maps a network failure to unexpected (S1-E7)", () => {
    expect(authFailureFrom(new AuthRetryableFetchError("Failed to fetch", 0))).toEqual({
      kind: "unexpected",
    });
  });

  it("maps Supabase's weak_password to the weak password failure (S1-AC23)", () => {
    const error = new AuthWeakPasswordError("Weak", 422, ["characters"]);
    expect(authFailureFrom(error)).toEqual({ kind: "weakPassword" });
  });

  it("maps a plain API error with the weak_password code to the same failure", () => {
    const error = new AuthApiError("Password is known to be weak", 422, "weak_password");
    expect(authFailureFrom(error)).toEqual({ kind: "weakPassword" });
  });

  it.each(["email_address_invalid", "validation_failed"])(
    "maps %s to the email field, never to the password",
    (code) => {
      const error = new AuthApiError("Invalid", 400, code);
      expect(authFailureFrom(error)).toEqual({
        kind: "field",
        field: "email",
        message: "Enter a valid email address.",
      });
    },
  );

  it("maps anything else to unexpected, never to provider text (NFR-26)", () => {
    expect(authFailureFrom(new AuthApiError("Database error", 500, "unexpected_failure"))).toEqual(
      { kind: "unexpected" },
    );
    expect(authFailureFrom(new Error("boom"))).toEqual({ kind: "unexpected" });
    expect(authFailureFrom("not an error")).toEqual({ kind: "unexpected" });
  });
});
