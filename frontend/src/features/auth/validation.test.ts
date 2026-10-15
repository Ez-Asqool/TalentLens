import { describe, expect, it } from "vitest";
import { EMAIL_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { emailError, normalizeEmail, passwordError, validateCredentials } from "./validation";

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

  it("rejects a sign up password shorter than PASSWORD_MIN_LENGTH (S1-AC4)", () => {
    const short = "x".repeat(PASSWORD_MIN_LENGTH - 1);
    expect(passwordError("signup", short)).toBe("Password must be at least 8 characters.");
    expect(passwordError("signup", "")).toBe("Password must be at least 8 characters.");
  });

  it("accepts a sign up password of exactly PASSWORD_MIN_LENGTH", () => {
    expect(passwordError("signup", "x".repeat(PASSWORD_MIN_LENGTH))).toBeUndefined();
  });

  it("does not trim: spaces count as characters", () => {
    expect(passwordError("signup", " ".repeat(PASSWORD_MIN_LENGTH))).toBeUndefined();
  });
});

describe("validateCredentials", () => {
  it("returns both field errors at once", () => {
    expect(validateCredentials("signup", "bad", "short")).toEqual({
      email: "Enter a valid email address.",
      password: "Password must be at least 8 characters.",
    });
  });

  it("returns no errors for valid input", () => {
    expect(validateCredentials("login", "recruiter@example.com", "secret")).toEqual({});
  });
});
