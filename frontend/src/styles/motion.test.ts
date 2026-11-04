import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// jsdom runs no CSS animation, so the lens sweep's rules are checked in the stylesheet itself.

// Tests run from frontend/ (npm test).
const motionCss = readFileSync(resolve(process.cwd(), "src/styles/motion.css"), "utf8");

function block(selector: RegExp): string {
  const match = motionCss.match(selector);
  expect(match, String(selector)).not.toBeNull();
  return match?.[1] ?? "";
}

describe("tl-lens-sweep (S1-B20, S1-AC31, D-77, NFR-28)", () => {
  it("animates only transform and opacity", () => {
    const keyframes = block(/@keyframes tl-lens-sweep \{([\s\S]*?)\n\}/);
    const properties = [...keyframes.matchAll(/([a-z-]+)\s*:/g)].map((match) => match[1]);

    expect(properties.length).toBeGreaterThan(0);
    expect(new Set(properties)).toEqual(new Set(["opacity", "transform"]));
  });

  it("plays once over --tl-dur-brand and never loops", () => {
    const rule = block(/\.tl-lens-sweep \{([\s\S]*?)\}/);

    expect(rule).toContain("var(--tl-dur-brand)");
    expect(rule).not.toMatch(/infinite|animation-iteration-count/);
  });
});
