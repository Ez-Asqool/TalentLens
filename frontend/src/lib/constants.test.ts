import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as constants from "./constants";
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

// The Constants table of docs/specs.md: rows like "| `NAME` | 5 | Spec 2 | ... |".
function specsConstantsTable(): Map<string, string> {
  // Tests run from frontend/ (npm test), so the docs folder is one level up.
  const specsPath = resolve(process.cwd(), "../docs/specs.md");
  const rows = readFileSync(specsPath, "utf-8").matchAll(/^\| `([A-Z_]+)` \| ([^|]+) \|/gm);
  return new Map(Array.from(rows, ([, name, value]) => [name, value.trim()]));
}

describe("constants match the Constants table of docs/specs.md", () => {
  const table = specsConstantsTable();
  const numericConstants = Object.entries(constants as Record<string, unknown>).filter(
    (entry): entry is [string, number] => typeof entry[1] === "number",
  );

  it("finds the table", () => {
    expect(table.size).toBeGreaterThan(30);
  });

  it.each(numericConstants)("%s has the value of the table", (name, value) => {
    expect(table.get(name)).toBe(String(value));
  });
});
