import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// WCAG contrast of the score tones, the fit label pills, and the Paused grey (NFR-24, S5-B26,
// D-64 amendment). The design's ratios were calculated by hand; this test computes them from the
// app token file, following var() references, so a token change that breaks a pair fails here.

// WCAG 2.1: 4.5:1 for normal text (1.4.3), 3:1 for graphics and icons (1.4.11).
const TEXT_MINIMUM = 4.5;
const GRAPHIC_MINIMUM = 3;

const TONES = ["strong", "possible", "weak"] as const;

function readTokenValues(): Map<string, string> {
  // Resolved from the project folder, as motion.test.ts does: a literal `new URL("./…",
  // import.meta.url)` is rewritten by Vite into an asset address, not a file path.
  const css = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const declarations = withoutComments.matchAll(/(--tl-[\w-]+)\s*:\s*([^;]+);/g);
  return new Map([...declarations].map((match) => [match[1], match[2].trim()]));
}

const tokenValues = readTokenValues();

// Follows var(--name) until a plain value; every colour checked here must end in #RRGGBB.
function resolveHex(tokenName: string): string {
  const value = tokenValues.get(tokenName);
  if (value === undefined) throw new Error(`${tokenName} is not defined in tokens.css`);
  const reference = /^var\((--tl-[\w-]+)\)$/.exec(value);
  if (reference) return resolveHex(reference[1]);
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error(`${tokenName} is not a #RRGGBB colour: ${value}`);
  return value;
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foregroundToken: string, backgroundToken: string): number {
  const [lighter, darker] = [relativeLuminance(resolveHex(foregroundToken)), relativeLuminance(resolveHex(backgroundToken))].sort(
    (first, second) => second - first,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

type Pair = [foreground: string, background: string];

const TEXT_PAIRS: Pair[] = [
  ...TONES.flatMap((tone): Pair[] => [
    // The score number and the chip text on the tone's own track, a white card, and the page.
    [`--tl-score-${tone}-text`, `--tl-score-${tone}-track`],
    [`--tl-score-${tone}-text`, "--tl-surface"],
    [`--tl-score-${tone}-text`, "--tl-canvas"],
    // The fit label pill.
    [`--tl-fit-${tone}-fg`, `--tl-fit-${tone}-bg`],
  ]),
  // Paused keeps its grey: the label and stat tile on stone tint, the sidebar bars on white.
  ["--tl-paused-fg", "--tl-stone-tint"],
  ["--tl-paused-fg", "--tl-surface"],
];

const GRAPHIC_PAIRS: Pair[] = TONES.flatMap((tone): Pair[] => [
  [`--tl-score-${tone}-arc`, `--tl-score-${tone}-track`],
  [`--tl-score-${tone}-arc`, "--tl-surface"],
]);

describe("contrast of the score tones, fit labels, and Paused", () => {
  it.each(TEXT_PAIRS)("text %s on %s is at least 4.5:1", (foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
  });

  it.each(GRAPHIC_PAIRS)("graphic %s on %s is at least 3:1", (foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
  });

  it("computes WCAG luminance (white 1, black 0) and a colour on itself as 1:1", () => {
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
    expect(relativeLuminance("#000000")).toBe(0);
    expect(contrastRatio("--tl-surface", "--tl-surface")).toBe(1);
  });
});
