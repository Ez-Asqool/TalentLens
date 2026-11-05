import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import { ScoreRing } from "./ScoreRing";
import styles from "./ScoreRing.module.css";

// The score ring (S5-B25, D-65). The fill animation itself and its reduced-motion stop are CSS
// (checked by hand); these tests check the text alternative, the geometry, and "once per
// evaluation". Each test uses its own evaluation ids, because the played ids last for the page.

function fill(container: HTMLElement): SVGCircleElement | null {
  return container.querySelector("[data-testid='score-ring-fill']");
}

describe("ScoreRing text", () => {
  it("reads as the fit score out of the maximum, with the drawing hidden", () => {
    const { container } = render(<ScoreRing score={86} evaluationId="text-1" />);

    expect(container.textContent).toBe(`Fit score86/ ${MAX_SCORE}`);
    expect(screen.getByText("Fit score").className).toBe("visually-hidden");
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("ScoreRing geometry", () => {
  it("fills the ring to the score", () => {
    const { container } = render(<ScoreRing score={86} evaluationId="geometry-1" />);

    expect(fill(container)?.getAttribute("pathLength")).toBe("100");
    expect(fill(container)?.getAttribute("stroke-dashoffset")).toBe("14");
  });

  it("draws a full ring at the maximum and no fill at the minimum", () => {
    const { container: full } = render(<ScoreRing score={MAX_SCORE} evaluationId="geometry-2" />);
    const { container: empty } = render(<ScoreRing score={MIN_SCORE} evaluationId="geometry-3" />);

    expect(fill(full)?.getAttribute("stroke-dashoffset")).toBe("0");
    expect(fill(empty)).toBeNull();
    expect(empty.textContent).toContain(String(MIN_SCORE));
  });

  it("keeps a score outside the range inside it", () => {
    const { container } = render(<ScoreRing score={MAX_SCORE + 20} evaluationId="geometry-4" />);

    expect(fill(container)?.getAttribute("stroke-dashoffset")).toBe("0");
    expect(container.textContent).toContain(`${MAX_SCORE}/`);
  });
});

describe("ScoreRing size", () => {
  it("draws the default ring when no size is given", () => {
    const { container } = render(<ScoreRing score={86} evaluationId="size-1" />);

    expect(container.firstElementChild?.className).toBe(styles.ring);
    expect(fill(container)?.getAttribute("stroke-width")).toBe("12");
  });

  it("draws the small comparison ring with a thicker stroke and the same text", () => {
    const { container } = render(<ScoreRing score={86} evaluationId="size-2" size="small" />);

    expect(container.firstElementChild?.className).toBe(`${styles.ring} ${styles.small}`);
    expect(fill(container)?.getAttribute("stroke-width")).toBe("14");
    expect(fill(container)?.getAttribute("stroke-dashoffset")).toBe("14");
    expect(container.textContent).toBe(`Fit score86/ ${MAX_SCORE}`);
  });
});

describe("ScoreRing fill animation (once per evaluation)", () => {
  it("plays the first time an evaluation is shown", () => {
    const { container } = render(<ScoreRing score={60} evaluationId="once-1" />);

    expect(fill(container)?.getAttribute("class")).toContain(styles.fillAnimated);
  });

  it("does not play again when the same evaluation is shown again, for example after a tab switch", () => {
    const first = render(<ScoreRing score={60} evaluationId="once-2" />);
    first.unmount();
    const { container } = render(<ScoreRing score={60} evaluationId="once-2" />);

    expect(fill(container)?.getAttribute("class")).not.toContain(styles.fillAnimated);
  });

  it("plays again for a new evaluation of the same candidate", () => {
    const { container, rerender } = render(<ScoreRing score={60} evaluationId="once-3" />);
    rerender(<ScoreRing score={72} evaluationId="once-4" />);

    expect(fill(container)?.getAttribute("class")).toContain(styles.fillAnimated);
    expect(fill(container)?.getAttribute("stroke-dashoffset")).toBe("28");
  });
});
