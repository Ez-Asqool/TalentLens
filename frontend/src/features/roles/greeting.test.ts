import { describe, expect, it } from "vitest";
import { firstNameOf, greetingFor, timeOfDay } from "./greeting";

// Local time on any day; only the hour and minute matter.
function at(hour: number, minute: number): Date {
  return new Date(2026, 10, 4, hour, minute);
}

describe("greetingFor (S1-B18, S1-AC29)", () => {
  it.each([
    [4, 59, "Good evening, Sara"],
    [5, 0, "Good morning, Sara"],
    [11, 59, "Good morning, Sara"],
    [12, 0, "Good afternoon, Sara"],
    [17, 59, "Good afternoon, Sara"],
    [18, 0, "Good evening, Sara"],
    [0, 0, "Good evening, Sara"],
  ])("at %i:%i local time says %s", (hour, minute, expected) => {
    expect(greetingFor(at(hour, minute), "Sara Lindqvist")).toBe(expected);
  });

  it("says Welcome back to an account without a full name (S1-AC30, S1-E22)", () => {
    expect(greetingFor(at(9, 0), null)).toBe("Welcome back");
    expect(greetingFor(at(9, 0), "   ")).toBe("Welcome back");
  });
});

describe("timeOfDay", () => {
  it("covers every hour with the three parts at the constant boundaries", () => {
    const parts = Array.from({ length: 24 }, (_, hour) => timeOfDay(hour));
    expect(parts.slice(0, 5).every((part) => part === "evening")).toBe(true);
    expect(parts.slice(5, 12).every((part) => part === "morning")).toBe(true);
    expect(parts.slice(12, 18).every((part) => part === "afternoon")).toBe(true);
    expect(parts.slice(18).every((part) => part === "evening")).toBe(true);
  });
});

describe("firstNameOf", () => {
  it("is the first word of the full name", () => {
    expect(firstNameOf("Sara Lindqvist")).toBe("Sara");
    expect(firstNameOf("  José   O’Brien-Smith ")).toBe("José");
    expect(firstNameOf("Anne-Marie d'Arc")).toBe("Anne-Marie");
    expect(firstNameOf("Cher")).toBe("Cher");
  });

  it("is null for no name, an empty name, or spaces only", () => {
    expect(firstNameOf(null)).toBeNull();
    expect(firstNameOf("")).toBeNull();
    expect(firstNameOf("   ")).toBeNull();
  });
});
