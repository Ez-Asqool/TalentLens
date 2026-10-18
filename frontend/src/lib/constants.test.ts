import { describe, expect, it } from "vitest";
import { PASSWORD_REQUIRED_CHARACTER_SETS } from "./constants";

function charactersWithCodes(ranges: [number, number][]): string[] {
  return ranges.flatMap(([first, last]) =>
    Array.from({ length: last - first + 1 }, (_, offset) => String.fromCharCode(first + offset)),
  );
}

describe("PASSWORD_REQUIRED_CHARACTER_SETS (D-46)", () => {
  it("has the 32 documented symbols: exactly the ASCII punctuation characters", () => {
    const symbols = Array.from(PASSWORD_REQUIRED_CHARACTER_SETS.symbol);
    const asciiPunctuation = charactersWithCodes([
      [33, 47],
      [58, 64],
      [91, 96],
      [123, 126],
    ]);

    expect(symbols).toHaveLength(32);
    expect(new Set(symbols).size).toBe(32);
    expect([...symbols].sort()).toEqual([...asciiPunctuation].sort());
  });

  it("has the letter and digit sets of the spec", () => {
    expect(PASSWORD_REQUIRED_CHARACTER_SETS.lowercase).toBe("abcdefghijklmnopqrstuvwxyz");
    expect(PASSWORD_REQUIRED_CHARACTER_SETS.uppercase).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(PASSWORD_REQUIRED_CHARACTER_SETS.digit).toBe("0123456789");
  });
});
