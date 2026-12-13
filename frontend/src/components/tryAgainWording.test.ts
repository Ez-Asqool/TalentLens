import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// "Try again" on every retry button, never "Retry" (TalentLens Design System.dc.html, "State
// blocks", D-87). A button label is JSX text (">Retry<") or a string literal ("Retry").
const SOURCE_ROOT = resolve(process.cwd(), "src");
const RETRY_LABEL = /(>\s*Retry\s*<)|(["'`]Retry["'`])/;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    const isSource = /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name);
    return isSource ? [path] : [];
  });
}

describe("retry wording (D-87)", () => {
  it("labels no button Retry in the app's source", () => {
    const offenders = sourceFiles(SOURCE_ROOT).filter((path) => RETRY_LABEL.test(readFileSync(path, "utf8")));
    expect(offenders.map((path) => relative(SOURCE_ROOT, path))).toEqual([]);
  });
});
