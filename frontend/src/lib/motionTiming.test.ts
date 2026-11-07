import { describe, expect, it } from "vitest";
import { cubicBezier, parseCubicBezier, parseDurationMs } from "./motionTiming";

describe("cubicBezier", () => {
  it("starts at 0 and ends at 1", () => {
    const ease = cubicBezier(0.16, 1, 0.3, 1);
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
  });

  it("keeps values outside the range at the ends", () => {
    const ease = cubicBezier(0.16, 1, 0.3, 1);
    expect(ease(-0.5)).toBe(0);
    expect(ease(1.5)).toBe(1);
  });

  it("is the identity for the linear curve", () => {
    const linear = cubicBezier(0, 0, 1, 1);
    for (const progress of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      expect(linear(progress)).toBeCloseTo(progress, 6);
    }
  });

  it("matches the CSS 'ease' curve at known points", () => {
    // cubic-bezier(0.25, 0.1, 0.25, 1): the browser's `ease`, a common reference.
    const ease = cubicBezier(0.25, 0.1, 0.25, 1);
    expect(ease(0.5)).toBeCloseTo(0.8024, 3);
    expect(ease(0.25)).toBeCloseTo(0.4085, 3);
  });

  it("rises fast then settles for --tl-ease-out, never going down", () => {
    const ease = cubicBezier(0.16, 1, 0.3, 1);
    expect(ease(0.5)).toBeGreaterThan(0.9);
    let previous = 0;
    for (let step = 1; step <= 100; step += 1) {
      const value = ease(step / 100);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });
});

describe("parseCubicBezier", () => {
  it("reads a token value with or without spaces", () => {
    expect(parseCubicBezier("cubic-bezier(0.16, 1, 0.3, 1)")?.(0.5)).toBeCloseTo(cubicBezier(0.16, 1, 0.3, 1)(0.5), 9);
    expect(parseCubicBezier(" cubic-bezier(0,0,1,1) ")?.(0.3)).toBeCloseTo(0.3, 6);
  });

  it("refuses anything else", () => {
    expect(parseCubicBezier("")).toBeNull();
    expect(parseCubicBezier("steps(4)")).toBeNull();
    expect(parseCubicBezier("cubic-bezier(0.1, 1, 0.3)")).toBeNull();
    expect(parseCubicBezier("cubic-bezier(a, 1, 0.3, 1)")).toBeNull();
    expect(parseCubicBezier("cubic-bezier(1.2, 1, 0.3, 1)")).toBeNull();
  });
});

// The exact strings Chrome's getComputedStyle(document.documentElement) returns for the motion
// tokens in the app, after the build's CSS minifier (read from the built CSS in headless Chrome,
// 2026-11-07). The first version of the parser refused ".9s" (the ring's duration then), so the
// count-up never ran; the ring is now 2400ms, returned as "2.4s".
describe("the motion tokens as the browser returns them", () => {
  it("reads --tl-dur-ring '2.4s' as 2400ms, and the earlier '.9s' as 900ms", () => {
    expect(parseDurationMs("2.4s")).toBe(2400);
    expect(parseDurationMs(".9s")).toBe(900);
  });

  it("reads --tl-ease-ring 'cubic-bezier(.33, 1, .68, 1)' as the token's curve", () => {
    const fromBrowser = parseCubicBezier("cubic-bezier(.33, 1, .68, 1)");
    const fromSource = cubicBezier(0.33, 1, 0.68, 1);
    for (const progress of [0.1, 0.5, 0.9]) {
      expect(fromBrowser?.(progress)).toBeCloseTo(fromSource(progress), 9);
    }
  });

  it("reads --tl-dur-panel '.36s' as 360ms", () => {
    expect(parseDurationMs(".36s")).toBeCloseTo(360, 9);
  });

  it("reads --tl-stagger '35ms', and '0s' under reduced motion", () => {
    expect(parseDurationMs("35ms")).toBe(35);
    expect(parseDurationMs("0s")).toBe(0);
  });

  it("reads --tl-ease-out 'cubic-bezier(.16, 1, .3, 1)' as the token's curve", () => {
    const fromBrowser = parseCubicBezier("cubic-bezier(.16, 1, .3, 1)");
    const fromSource = cubicBezier(0.16, 1, 0.3, 1);
    for (const progress of [0.1, 0.5, 0.9]) {
      expect(fromBrowser?.(progress)).toBeCloseTo(fromSource(progress), 9);
    }
  });
});

describe("other forms a minifier or browser may write", () => {
  it("reads durations with spaces around, in upper case, and in exponent form", () => {
    expect(parseDurationMs(" .9s ")).toBe(900);
    expect(parseDurationMs("900MS")).toBe(900);
    expect(parseDurationMs("9e2ms")).toBe(900);
    expect(parseDurationMs("1s")).toBe(1000);
  });

  it("reads a curve with no spaces, in upper case, or as a keyword", () => {
    expect(parseCubicBezier("cubic-bezier(.16,1,.3,1)")?.(0.5)).toBeCloseTo(cubicBezier(0.16, 1, 0.3, 1)(0.5), 9);
    expect(parseCubicBezier("CUBIC-BEZIER(0, 0, 1, 1)")?.(0.4)).toBeCloseTo(0.4, 6);
    expect(parseCubicBezier("linear")?.(0.4)).toBeCloseTo(0.4, 6);
    expect(parseCubicBezier("ease")?.(0.5)).toBeCloseTo(0.8024, 3);
    expect(parseCubicBezier("ease-out")).not.toBeNull();
    expect(parseCubicBezier("ease-in-out")).not.toBeNull();
  });
});

describe("parseDurationMs", () => {
  it("reads milliseconds and seconds", () => {
    expect(parseDurationMs("900ms")).toBe(900);
    expect(parseDurationMs(" 0ms")).toBe(0);
    expect(parseDurationMs("0.9s")).toBe(900);
  });

  it("refuses anything else", () => {
    expect(parseDurationMs("")).toBeNull();
    expect(parseDurationMs("900")).toBeNull();
    expect(parseDurationMs("fast")).toBeNull();
    expect(parseDurationMs("-1ms")).toBeNull();
  });
});
