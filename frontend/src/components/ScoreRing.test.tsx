import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import { parseCubicBezier, parseDurationMs } from "@/lib/motionTiming";
import { ScoreRing } from "./ScoreRing";
import styles from "./ScoreRing.module.css";

// The score ring (S5-B25, S5-B26, D-65). The fill itself is CSS (checked by eye); these tests check
// the name, the tones, the geometry, the played record, and the count-up of the number with fake
// animation frames and a fake clock. Each test uses its own evaluation ids, because the played
// record lasts for the page load.

// The motion tokens as the app defines them, read from tokens.css, so no timing is copied here.
const MOTION_TOKENS = ["--tl-dur-ring", "--tl-ease-ring", "--tl-stagger"] as const;
const tokenCss = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");

function tokenValue(name: string): string {
  const match = new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(tokenCss);
  if (!match) throw new Error(`${name} is not in tokens.css`);
  return match[1].trim();
}

const durationMs = parseDurationMs(tokenValue("--tl-dur-ring")) as number;
const staggerMs = parseDurationMs(tokenValue("--tl-stagger")) as number;
const ease = parseCubicBezier(tokenValue("--tl-ease-ring")) as (progress: number) => number;
// The fake animation frames run every 16ms of the fake clock.
const FRAME_MS = 16;

function useMotionTokens() {
  for (const name of MOTION_TOKENS) document.documentElement.style.setProperty(name, tokenValue(name));
}

function setReducedMotion(isReduced: boolean) {
  window.matchMedia = vi.fn((query: string) => ({ matches: isReduced, media: query }) as MediaQueryList);
}

function fill(container: HTMLElement): SVGCircleElement | null {
  return container.querySelector("[data-testid='score-ring-fill']");
}

function shownNumber(): number {
  return Number(screen.getByTestId("score-ring-number").textContent);
}

// Moves the fake clock and runs the frames that fall in that time, as a visible tab would.
function advance(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

// The first frame at or after a time, counted from the render.
function frameAtOrAfter(milliseconds: number): number {
  return Math.ceil(milliseconds / FRAME_MS) * FRAME_MS;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  useMotionTokens();
  setReducedMotion(false);
});

afterEach(() => {
  // The frame spies of the unmount and hidden-tab tests must not reach the next test.
  vi.restoreAllMocks();
  vi.useRealTimers();
  for (const name of MOTION_TOKENS) document.documentElement.style.removeProperty(name);
  Reflect.deleteProperty(window, "matchMedia");
});

describe("ScoreRing name and text", () => {
  it.each([
    ["strong", "Strong match"],
    ["possible", "Possible match"],
    ["weak", "Weak match"],
  ] as const)("is one image named with the final score and the %s label from the first render", (fit, words) => {
    render(<ScoreRing score={86} fit={fit} evaluationId={`name-${fit}`} />);

    // The number is still counting (0), but the name already says the final score.
    expect(shownNumber()).toBe(MIN_SCORE);
    expect(screen.getByRole("img", { name: `Score 86 out of ${MAX_SCORE}, ${words}` })).toBeTruthy();
  });

  it("hides the drawing and the counting number from screen readers", () => {
    const { container } = render(<ScoreRing score={86} fit="strong" evaluationId="name-hidden" />);

    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByTestId("score-ring-number").parentElement?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows '/ 100' in the default ring and the number only in the small ring", () => {
    // Without the duration token the number is final at once, so the text is complete.
    document.documentElement.style.removeProperty("--tl-dur-ring");
    const { container: large } = render(<ScoreRing score={86} fit="strong" evaluationId="text-large" />);
    const { container: small } = render(<ScoreRing score={86} fit="strong" evaluationId="text-small" size="small" />);

    expect(large.textContent).toBe(`86/ ${MAX_SCORE}`);
    expect(small.textContent).toBe("86");
  });
});

describe("ScoreRing tones (S5-B26)", () => {
  it.each(["strong", "possible", "weak"] as const)("uses the %s tone class from the fit label", (fit) => {
    const { container } = render(<ScoreRing score={60} fit={fit} evaluationId={`tone-${fit}`} />);

    expect(container.firstElementChild?.className).toBe(`${styles.ring} ${styles[fit]}`);
  });

  it("takes the tone from the fit label, not from the score", () => {
    // A score the thresholds would call Strong, sent as Weak: the ring follows the backend.
    const { container } = render(<ScoreRing score={90} fit="weak" evaluationId="tone-from-label" />);

    expect(container.firstElementChild?.className).toContain(styles.weak);
    expect(screen.getByRole("img", { name: `Score 90 out of ${MAX_SCORE}, Weak match` })).toBeTruthy();
  });
});

describe("ScoreRing geometry", () => {
  it("fills the ring to the score", () => {
    const { container } = render(<ScoreRing score={86} fit="strong" evaluationId="geometry-1" />);

    expect(fill(container)?.getAttribute("pathLength")).toBe("100");
    expect(fill(container)?.getAttribute("stroke-dashoffset")).toBe("14");
  });

  it("draws a full ring at the maximum and no fill at the minimum", () => {
    const { container: full } = render(<ScoreRing score={MAX_SCORE} fit="strong" evaluationId="geometry-2" />);
    const { container: empty } = render(<ScoreRing score={MIN_SCORE} fit="weak" evaluationId="geometry-3" />);

    expect(fill(full)?.getAttribute("stroke-dashoffset")).toBe("0");
    expect(fill(empty)).toBeNull();
    expect(empty.textContent).toContain(String(MIN_SCORE));
  });

  it("keeps a score outside the range inside it", () => {
    render(<ScoreRing score={MAX_SCORE + 20} fit="strong" evaluationId="geometry-4" />);

    expect(screen.getByRole("img", { name: `Score ${MAX_SCORE} out of ${MAX_SCORE}, Strong match` })).toBeTruthy();
  });

  it("draws the small ring with a thicker stroke and the same fill", () => {
    const { container } = render(<ScoreRing score={86} fit="strong" evaluationId="size-small" size="small" />);

    expect(container.firstElementChild?.className).toBe(`${styles.ring} ${styles.strong} ${styles.small}`);
    expect(fill(container)?.getAttribute("stroke-width")).toBe("20");
    expect(fill(container)?.getAttribute("stroke-dashoffset")).toBe("14");
  });

  it("draws the extra small ring of the score strip like the small one, with its own size class", () => {
    const { container } = render(<ScoreRing score={86} fit="weak" evaluationId="size-extra-small" size="extraSmall" />);

    expect(container.firstElementChild?.className).toBe(`${styles.ring} ${styles.weak} ${styles.small} ${styles.extraSmall}`);
    expect(fill(container)?.getAttribute("stroke-width")).toBe("20");
    expect(container.textContent).not.toContain(`/ ${MAX_SCORE}`);
  });
});

describe("ScoreRing count-up (S5-B25)", () => {
  it("starts at 0, is at the eased value midway, and ends at the score with the fill's duration", () => {
    render(<ScoreRing score={80} fit="strong" evaluationId="count-1" />);
    expect(shownNumber()).toBe(MIN_SCORE);

    const midway = frameAtOrAfter(durationMs / 2);
    advance(midway);
    expect(shownNumber()).toBe(Math.round(80 * ease(midway / durationMs)));
    expect(shownNumber()).toBeLessThan(80);

    advance(frameAtOrAfter(durationMs) - midway);
    expect(shownNumber()).toBe(80);
  });

  it("never goes down while counting", () => {
    render(<ScoreRing score={67} fit="possible" evaluationId="count-2" />);
    let previous = shownNumber();
    for (let time = 0; time <= durationMs; time += FRAME_MS) {
      advance(FRAME_MS);
      expect(shownNumber()).toBeGreaterThanOrEqual(previous);
      previous = shownNumber();
    }
    expect(previous).toBe(67);
  });

  it("shows the final number at once under reduced motion", () => {
    setReducedMotion(true);
    render(<ScoreRing score={74} fit="possible" evaluationId="count-reduced" />);

    expect(shownNumber()).toBe(74);
  });

  it("shows the final number at once when the motion tokens cannot be read", () => {
    document.documentElement.style.removeProperty("--tl-dur-ring");
    render(<ScoreRing score={74} fit="possible" evaluationId="count-no-tokens" />);

    expect(shownNumber()).toBe(74);
  });

  it("cancels its animation frame when it unmounts", () => {
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    const { unmount } = render(<ScoreRing score={74} fit="possible" evaluationId="count-unmount" />);
    advance(FRAME_MS);

    unmount();

    expect(cancel).toHaveBeenCalled();
    expect(() => advance(durationMs)).not.toThrow();
  });

  it("starts --tl-stagger × index late, together with the fill's delay", () => {
    const { container } = render(<ScoreRing score={80} fit="strong" evaluationId="count-delay" staggerIndex={2} />);
    const delayMs = 2 * staggerMs;

    advance(frameAtOrAfter(delayMs) - FRAME_MS);
    expect(shownNumber()).toBe(MIN_SCORE);
    expect(fill(container)?.style.getPropertyValue("--ring-stagger-index")).toBe("2");

    advance(frameAtOrAfter(delayMs + durationMs));
    expect(shownNumber()).toBe(80);
  });

  it("shows the final number on the first frame after a hidden tab comes back", () => {
    // A hidden tab runs no animation frames while the clock goes on: hold them back, then run one.
    const heldFrames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => heldFrames.push(callback));
    render(<ScoreRing score={88} fit="strong" evaluationId="count-hidden" />);

    act(() => {
      vi.advanceTimersByTime(durationMs * 3);
    });
    expect(shownNumber()).toBe(MIN_SCORE);

    act(() => heldFrames.shift()?.(performance.now()));
    expect(shownNumber()).toBe(88);
  });
});

describe("ScoreRing count-up in the browser's conditions", () => {
  it("counts up with the token values as Chrome returns them after the build ('2.4s', 'cubic-bezier(.33, 1, .68, 1)')", () => {
    // The strings read with getComputedStyle from the built CSS (2026-11-07); the first parser
    // refused the minified form (".9s" then) and showed the final score at once.
    document.documentElement.style.setProperty("--tl-dur-ring", "2.4s");
    document.documentElement.style.setProperty("--tl-ease-ring", "cubic-bezier(.33, 1, .68, 1)");
    render(<ScoreRing score={74} fit="possible" evaluationId="browser-1" />);

    expect(shownNumber()).toBe(MIN_SCORE);
    advance(frameAtOrAfter(durationMs / 2));
    expect(shownNumber()).toBeGreaterThan(MIN_SCORE);
    expect(shownNumber()).toBeLessThan(74);
    advance(frameAtOrAfter(durationMs));
    expect(shownNumber()).toBe(74);
  });

  it("still plays under StrictMode, whose second effect run must not mark it as already played", () => {
    const { container } = render(
      <StrictMode>
        <ScoreRing score={74} fit="possible" evaluationId="strict-1" />
      </StrictMode>,
    );

    expect(fill(container)?.getAttribute("class")).toContain(styles.fillAnimated);
    expect(shownNumber()).toBe(MIN_SCORE);
    advance(frameAtOrAfter(durationMs));
    expect(shownNumber()).toBe(74);
  });

  it("warns on the development server when a token cannot be read, and shows the final score", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    document.documentElement.style.setProperty("--tl-dur-ring", "slow");
    render(<ScoreRing score={74} fit="possible" evaluationId="warn-1" />);

    expect(shownNumber()).toBe(74);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('--tl-dur-ring could not be read ("slow")'));
    vi.unstubAllEnvs();
  });

  it("does not warn outside the development server", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    document.documentElement.style.setProperty("--tl-dur-ring", "slow");
    render(<ScoreRing score={74} fit="possible" evaluationId="warn-2" />);

    expect(shownNumber()).toBe(74);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("ScoreRing played record (once per evaluation, S5-B25)", () => {
  it("plays the first time an evaluation is shown", () => {
    const { container } = render(<ScoreRing score={60} fit="possible" evaluationId="once-1" />);

    expect(fill(container)?.getAttribute("class")).toContain(styles.fillAnimated);
    expect(shownNumber()).toBe(MIN_SCORE);
  });

  it("does not play again when the same evaluation is shown again, for example after a tab switch", () => {
    const first = render(<ScoreRing score={60} fit="possible" evaluationId="once-2" />);
    first.unmount();
    const { container } = render(<ScoreRing score={60} fit="possible" evaluationId="once-2" />);

    expect(fill(container)?.getAttribute("class")).not.toContain(styles.fillAnimated);
    expect(shownNumber()).toBe(60);
  });

  it("plays again for a new evaluation of the same candidate", () => {
    const { container, rerender } = render(<ScoreRing score={60} fit="possible" evaluationId="once-3" />);
    advance(frameAtOrAfter(durationMs));
    rerender(<ScoreRing score={72} fit="possible" evaluationId="once-4" />);

    expect(fill(container)?.getAttribute("class")).toContain(styles.fillAnimated);
    expect(fill(container)?.getAttribute("stroke-dashoffset")).toBe("28");
    expect(shownNumber()).toBe(MIN_SCORE);
    advance(frameAtOrAfter(durationMs));
    expect(shownNumber()).toBe(72);
  });

  it("replays every time with replay, and does not mark the evaluation as played (S7-B24)", () => {
    const first = render(<ScoreRing score={60} fit="possible" evaluationId="replay-1" replay />);
    first.unmount();
    const second = render(<ScoreRing score={60} fit="possible" evaluationId="replay-1" replay />);
    expect(fill(second.container)?.getAttribute("class")).toContain(styles.fillAnimated);
    second.unmount();

    const { container } = render(<ScoreRing score={60} fit="possible" evaluationId="replay-1" />);
    expect(fill(container)?.getAttribute("class")).toContain(styles.fillAnimated);
  });
});
