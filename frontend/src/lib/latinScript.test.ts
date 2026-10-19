import { describe, expect, it } from "vitest";
import { containsNonLatinLetter } from "./latinScript";

// The same cases as backend/tests/core/test_latin_script.py.
describe("containsNonLatinLetter (S2-B14)", () => {
  it.each([
    "Senior Backend Engineer",
    "C# / .NET (5+ years)", // S2-AC26
    "Développeur logiciel à Paris, équipe données", // S2-E23
    "José O'Brien-Smith, Ñandú, Straße",
    "+ # . / ( ) & - 100% 3.5",
    "",
  ])("lets Latin text pass: %s", (text) => {
    expect(containsNonLatinLetter(text)).toBe(false);
  });

  it.each([
    "مهندس برمجيات",
    "Python developer, speaks العربية", // S2-E22
    "Инженер",
    "软件工程师",
    "Ελληνικά",
    "Engineer ש",
  ])("rejects letters of another script: %s", (text) => {
    expect(containsNonLatinLetter(text)).toBe(true);
  });
});
