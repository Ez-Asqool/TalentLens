import { describe, expect, it } from "vitest";
import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, NAME_MIN_LENGTH } from "@/lib/constants";
import { consentRule, emailRule, nameRule } from "./validation";

// The same cases as backend/tests/applications/test_applicant_validation.py (D-51).
describe("nameRule", () => {
  it.each([
    "José O'Brien-Smith",
    "Zoë Ångström",
    "Søren Müller",
    "Núñez Jr.",
    "D’Angelo",
    "Łucja Wiśniewska",
    "J.",
    "José",
  ])("accepts %s (accented Latin letters, S3-AC24, S3-E13)", (name) => {
    expect(nameRule(`  ${name}  `)).toBeNull();
  });

  it.each(["جين دو", "Иван Петров", "Jane2", "<b>Jane</b>", "Jane_Doe", "Jane & John", "--", "Jane\tDoe"])(
    "refuses %s with english_only",
    (name) => {
      expect(nameRule(name)).toBe("english_only");
    },
  );

  it("checks presence and length after trimming", () => {
    expect(nameRule("")).toBe("required");
    expect(nameRule("   ")).toBe("required");
    expect(nameRule("J".repeat(NAME_MIN_LENGTH - 1))).toBe("too_short");
    expect(nameRule("J".repeat(NAME_MAX_LENGTH + 1))).toBe("too_long");
    expect(nameRule("J".repeat(NAME_MAX_LENGTH))).toBeNull();
  });
});

describe("emailRule", () => {
  it("accepts a basic shape, trimmed, in any letter case (S3-E11, S3-E23)", () => {
    expect(emailRule("  Jane.Doe@Example.COM ")).toBeNull();
    expect(emailRule("nobody@nowhere.invalid")).toBeNull();
    expect(emailRule("a@b.c")).toBeNull();
  });

  it("refuses empty, malformed and too long addresses", () => {
    expect(emailRule("")).toBe("required");
    expect(emailRule("jane.example.com")).toBe("invalid");
    expect(emailRule("jane@example")).toBe("invalid");
    expect(emailRule("ja ne@example.com")).toBe("invalid");
    const tooLong = `${"a".repeat(EMAIL_MAX_LENGTH - "@example.com".length + 1)}@example.com`;
    expect(emailRule(tooLong)).toBe("too_long");
  });
});

describe("consentRule", () => {
  it("requires the box to be checked", () => {
    expect(consentRule(false)).toBe("required");
    expect(consentRule(true)).toBeNull();
  });
});
