import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The app token file is a copy of the design token file plus app-only tokens (D-43, D-64,
// architecture.md section 10). These tests catch a copy that drifted from the design.

const DESIGN_TOKENS_PATH = "../../../docs/design/tokens/talentlens-tokens.css";
const APP_TOKENS_PATH = "./tokens.css";

// The only design tokens the app copy changes: next/font serves the fonts under generated names.
const FONT_TOKENS_POINTED_AT_NEXT_FONT = ["--tl-font-sans", "--tl-font-title"];

const REDUCED_MOTION_BLOCK = /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\n\}/;

function readStylesheet(relativePath: string): string {
  return readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), "utf8");
}

function withoutComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

// Declarations outside the reduced-motion block, in file order, as [name, value] pairs.
function tokenDeclarations(css: string): Array<[string, string]> {
  const body = withoutComments(css).replace(REDUCED_MOTION_BLOCK, "");
  return [...body.matchAll(/(--tl-[\w-]+)\s*:\s*([^;]+);/g)].map((match) => [
    match[1],
    match[2].trim(),
  ]);
}

const designTokens = new Map(tokenDeclarations(readStylesheet(DESIGN_TOKENS_PATH)));
const appDeclarations = tokenDeclarations(readStylesheet(APP_TOKENS_PATH));
const appTokens = new Map(appDeclarations);

describe("tokens.css", () => {
  it("repeats every design token with the design value", () => {
    const copiedNames = [...designTokens.keys()].filter(
      (name) => !FONT_TOKENS_POINTED_AT_NEXT_FONT.includes(name),
    );
    for (const name of copiedNames) {
      expect(appTokens.get(name), name).toBe(designTokens.get(name));
    }
  });

  it("points the two font tokens at the next/font variables", () => {
    expect(appTokens.get("--tl-font-sans")).toMatch(/^var\(--font-fira-sans\), /);
    expect(appTokens.get("--tl-font-title")).toBe(
      "var(--font-bricolage-grotesque), var(--tl-font-sans)",
    );
  });

  it("defines each token once, so an app-only token never overrides a design token", () => {
    const names = appDeclarations.map(([name]) => name);
    expect(names.length).toBe(new Set(names).size);
  });

  it("keeps the design's reduced-motion block unchanged", () => {
    const designBlock = readStylesheet(DESIGN_TOKENS_PATH).match(REDUCED_MOTION_BLOCK);
    const appBlock = readStylesheet(APP_TOKENS_PATH).match(REDUCED_MOTION_BLOCK);
    expect(designBlock).not.toBeNull();
    expect(appBlock?.[0]).toBe(designBlock?.[0]);
  });

  it("does not define the shell's run-time variables as tokens", () => {
    expect(appTokens.has("--tl-shell-left")).toBe(false);
    expect(appTokens.has("--tl-shell-top")).toBe(false);
  });
});
