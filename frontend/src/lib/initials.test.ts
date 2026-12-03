import { describe, expect, it } from "vitest";
import { initialsOf } from "./initials";

describe("initialsOf", () => {
  it.each([
    ["Jane Doe", "JD"],
    ["Amara Grace Osei", "AO"],
    ["  jane   doe  ", "JD"],
    ["Prince", "P"],
    ["Élodie Øster", "ÉØ"],
    ["J. R. R. Tolkien", "JT"],
    ["", ""],
    ["123 !!", ""],
  ])("%j gives %j", (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });
});
