import { describe, expect, it } from "vitest";
import { experienceText, rankText, stripItemLabel, stripNames } from "./copy";

describe("experienceText (S7-B22, S7-AC25)", () => {
  it.each([
    [8, 5, "met", "8 yrs", ", min 5", "Experience: 8 years, AI estimate, role minimum 5 years, meets the minimum"],
    [5, 5, "met", "5 yrs", ", min 5", "Experience: 5 years, AI estimate, role minimum 5 years, meets the minimum"],
    [3, 5, "notMet", "3 yrs", ", min 5", "Experience: 3 years, AI estimate, role minimum 5 years, below the minimum"],
    [null, 5, "notEstimated", "Not estimated", ", min 5", "Experience: not estimated, role minimum 5 years"],
    [8, null, "noMinimum", "8 yrs", " · no minimum", "Experience: 8 years, AI estimate, no minimum"],
    [null, null, "noMinimum", "Not estimated", " · no minimum", "Experience: not estimated, no minimum"],
    [1, 1, "met", "1 yrs", ", min 1", "Experience: 1 year, AI estimate, role minimum 1 year, meets the minimum"],
    [0, 0, "met", "0 yrs", ", min 0", "Experience: 0 years, AI estimate, role minimum 0 years, meets the minimum"],
  ] as const)("reads %s years against a minimum of %s as %s", (years, minimum, status, value, minimumText, spoken) => {
    expect(experienceText(years, minimum)).toEqual({ status, value, minimum: minimumText, spoken });
  });
});

describe("rankText and stripItemLabel (S7-B21, S7-B23)", () => {
  it("says the rank, with top match for a top card", () => {
    expect(rankText(1, 4, true)).toBe("Rank 1 of 4, top match");
    expect(rankText(3, 4, false)).toBe("Rank 3 of 4");
  });

  it("names a strip item with the candidate, the ring's name, and top match", () => {
    expect(stripItemLabel("Anna Kowalski", "Score 81 out of 100, Strong match", true)).toBe(
      "Anna Kowalski: Score 81 out of 100, Strong match, top match",
    );
    expect(stripItemLabel("Omar Haddad", "Score 40 out of 100, Weak match", false)).toBe(
      "Omar Haddad: Score 40 out of 100, Weak match",
    );
  });
});

describe("stripNames (S7-B20, S7-AC22)", () => {
  const candidate = (name: string, email: string) => ({ name, email });

  it("uses the first name when every first name differs", () => {
    expect(stripNames([candidate("Anna Kowalski", "a@example.com"), candidate("Omar Haddad", "o@example.com")])).toEqual([
      "Anna",
      "Omar",
    ]);
  });

  it("adds the last name's initial when a first name is shared", () => {
    expect(stripNames([candidate("Anna Kowalski", "a@example.com"), candidate("Anna Lee", "l@example.com")])).toEqual([
      "Anna K.",
      "Anna L.",
    ]);
  });

  it("adds the email name when the initial is also shared, and leaves the others short", () => {
    const names = stripNames([
      candidate("Anna Kowalski", "anna.k@example.com"),
      candidate("Anna Kim", "anna.kim@example.com"),
      candidate("Omar Haddad", "omar@example.com"),
    ]);
    expect(names).toEqual(["Anna K. · anna.k", "Anna K. · anna.kim", "Omar"]);
  });

  it("keeps a one-word name as it is when the first name is shared", () => {
    expect(stripNames([candidate("Cher", "c@example.com"), candidate("Cher O’Neil", "o@example.com")])).toEqual([
      "Cher",
      "Cher O.",
    ]);
  });
});
