// Motion timing read from the motion tokens, so code that animates by hand (the score count-up,
// S5-B25) keeps the same duration and curve as the CSS it runs beside, with no copied literal.
// The parsers read the values as the browser returns them after the build's CSS minifier, which
// rewrites them: tokens.css says "2400ms" and "cubic-bezier(0.33, 1, 0.68, 1)", but Chrome's
// getComputedStyle returns "2.4s" and "cubic-bezier(.33, 1, .68, 1)" (checked on the built CSS,
// 2026-11-07; "900ms" became ".9s" before). A minifier may also turn a standard curve into its
// keyword.

export type Easing = (progress: number) => number;

// Steps of the bisection that finds the curve's parameter for a progress value; 40 halvings of
// [0, 1] are far finer than a pixel or a whole score point.
const BISECTION_STEPS = 40;

// One coordinate of a CSS cubic-bezier whose end points are (0, 0) and (1, 1), at parameter t.
function bezierCoordinate(t: number, firstControl: number, secondControl: number): number {
  const linear = 3 * firstControl;
  const square = 3 * secondControl - 6 * firstControl;
  const cube = 1 - 3 * secondControl + 3 * firstControl;
  return ((cube * t + square) * t + linear) * t;
}

// The easing of CSS `cubic-bezier(x1, y1, x2, y2)`: for a progress (time) between 0 and 1, the
// eased output. x1 and x2 lie in [0, 1], so x grows with t and a bisection finds t.
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing {
  return (progress: number) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let step = 0; step < BISECTION_STEPS; step += 1) {
      const middle = (low + high) / 2;
      if (bezierCoordinate(middle, x1, x2) < progress) low = middle;
      else high = middle;
    }
    return bezierCoordinate((low + high) / 2, y1, y2);
  };
}

const CUBIC_BEZIER_PATTERN = /^cubic-bezier\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/i;

// The CSS keywords for standard curves (CSS Easing Functions Level 1), as a minifier may write them.
const KEYWORD_CURVES: Record<string, [number, number, number, number]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};

// A token value such as "cubic-bezier(0.16, 1, 0.3, 1)", "cubic-bezier(.16,1,.3,1)", or a curve
// keyword; null for anything else, including the x values outside [0, 1] that CSS itself rejects.
export function parseCubicBezier(value: string): Easing | null {
  const text = value.trim().toLowerCase();
  const keywordCurve = KEYWORD_CURVES[text];
  if (keywordCurve) return cubicBezier(...keywordCurve);
  const match = CUBIC_BEZIER_PATTERN.exec(text);
  if (!match) return null;
  const [x1, y1, x2, y2] = match.slice(1).map(Number);
  if ([x1, y1, x2, y2].some((number) => !Number.isFinite(number))) return null;
  if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) return null;
  return cubicBezier(x1, y1, x2, y2);
}

// A CSS <time>: a non-negative number in any CSS form ("900", ".9", "0.9", "9e2") and a unit in
// any letter case.
const DURATION_PATTERN = /^\+?((?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(ms|s)$/i;

// A token value such as "900ms", "0.9s", or ".9s" in milliseconds; null for anything else.
export function parseDurationMs(value: string): number | null {
  const match = DURATION_PATTERN.exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return null;
  return match[2].toLowerCase() === "s" ? amount * 1000 : amount;
}
