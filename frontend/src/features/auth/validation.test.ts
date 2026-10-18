import { describe, expect, it } from "vitest";
import { EMAIL_MAX_LENGTH } from "@/lib/constants";
import {
  emailError,
  followingPasswordError,
  normalizeEmail,
  passwordError,
  validateCredentials,
} from "./validation";

const REQUIREMENTS = "Password must meet all the requirements below.";
const TOO_LONG = "Password is too long.";
const VALID = "Quiet-Ledger42";
const TOO_LONG_BUT_VALID = "Aa1!" + "é".repeat(35);

describe("normalizeEmail (S1-E2)", () => {
  it("trims and lowercases, so both spellings are the same email", () => {
    expect(normalizeEmail("  Recruiter@Example.COM ")).toBe("recruiter@example.com");
    expect(normalizeEmail("recruiter@example.com")).toBe("recruiter@example.com");
  });
});

describe("emailError", () => {
  it.each(["recruiter@example.com", "a.b+tag@sub.example.co"])("accepts %s", (email) => {
    expect(emailError(email)).toBeUndefined();
  });

  it.each(["", "recruiter", "recruiter@example", "@example.com", "a b@example.com", "a@@b.com"])(
    "rejects %j",
    (email) => {
      expect(emailError(email)).toBe("Enter a valid email address.");
    },
  );

  it("accepts EMAIL_MAX_LENGTH characters and rejects one more", () => {
    const domain = "@example.com";
    const atLimit = "a".repeat(EMAIL_MAX_LENGTH - domain.length) + domain;
    expect(atLimit).toHaveLength(EMAIL_MAX_LENGTH);
    expect(emailError(atLimit)).toBeUndefined();
    expect(emailError("a" + atLimit)).toBe("Enter a valid email address.");
  });
});

describe("passwordError", () => {
  it("asks for a password on Log in when it is empty", () => {
    expect(passwordError("login", "")).toBe("Enter your password.");
    expect(passwordError("login", "x")).toBeUndefined();
  });

  it("checks no rule on Log in, so existing accounts keep working (S1-B11)", () => {
    expect(passwordError("login", "12345678")).toBeUndefined();
    expect(passwordError("login", TOO_LONG_BUT_VALID)).toBeUndefined();
  });

  it("rejects a short or rule-breaking sign up password (S1-AC4, S1-AC18)", () => {
    expect(passwordError("signup", "")).toBe(REQUIREMENTS);
    expect(passwordError("signup", "Ab1!def")).toBe(REQUIREMENTS);
    expect(passwordError("signup", "12345678")).toBe(REQUIREMENTS);
  });

  it("accepts a sign up password of exactly PASSWORD_MIN_LENGTH that meets every rule", () => {
    expect(passwordError("signup", "Ab1!defg")).toBeUndefined();
  });

  it("rejects a sign up password over PASSWORD_MAX_LENGTH bytes (S1-AC22)", () => {
    expect(passwordError("signup", TOO_LONG_BUT_VALID)).toBe(TOO_LONG);
  });

  it("reports the rules before the length limit when both fail", () => {
    expect(passwordError("signup", "a".repeat(80))).toBe(REQUIREMENTS);
  });

  it("does not trim: spaces count as characters (S1-E15)", () => {
    expect(passwordError("signup", " Ab1!de ")).toBeUndefined();
  });
});

describe("followingPasswordError (S1-B15)", () => {
  it("keeps the requirements error while a rule is unmet and drops it once all are met", () => {
    expect(followingPasswordError("Ab1", REQUIREMENTS)).toBe(REQUIREMENTS);
    expect(followingPasswordError(VALID, REQUIREMENTS)).toBeUndefined();
  });

  it("brings the requirements error back when a rule becomes unmet again", () => {
    expect(followingPasswordError("Ab1", undefined)).toBe(REQUIREMENTS);
  });

  it("drops the too-long error once the password fits, and never adds it while typing", () => {
    expect(followingPasswordError(TOO_LONG_BUT_VALID, TOO_LONG)).toBe(TOO_LONG);
    expect(followingPasswordError("Aa1!" + "é".repeat(34), TOO_LONG)).toBeUndefined();
    expect(followingPasswordError(TOO_LONG_BUT_VALID, undefined)).toBeUndefined();
  });
});

describe("validateCredentials", () => {
  it("returns both field errors at once", () => {
    expect(validateCredentials("signup", "bad", "short")).toEqual({
      email: "Enter a valid email address.",
      password: REQUIREMENTS,
    });
  });

  it("returns no errors for valid input", () => {
    expect(validateCredentials("login", "recruiter@example.com", "secret")).toEqual({});
  });
});
