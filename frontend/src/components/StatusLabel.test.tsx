import { render } from "@testing-library/react";
import { CircleCheck } from "lucide-react";
import { describe, expect, it } from "vitest";
import { FitLabel } from "./FitLabel";
import fitStyles from "./FitLabel.module.css";
import { StatusLabel } from "./StatusLabel";
import styles from "./StatusLabel.module.css";

// Status and fit labels (the design's "Status and fit labels" and "Role status"). The word is
// always shown and every mark is hidden from screen readers (NFR-24).

describe("StatusLabel", () => {
  it("shows the word with a hidden icon, in its tone", () => {
    const { container } = render(<StatusLabel icon={CircleCheck} tone="plain" word="Evaluated" />);
    const label = container.firstElementChild as HTMLElement;

    expect(label.textContent).toBe("Evaluated");
    expect(label.className).toContain(styles.plain);
    expect(label.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows a hidden pulsing dot for work still running", () => {
    const { container } = render(<StatusLabel icon="pulse" tone="plain" word="Processing" />);

    expect(container.querySelector(`.${styles.pulse}`)?.getAttribute("aria-hidden")).toBe("true");
  });

  it("has a small size", () => {
    const { container } = render(<StatusLabel icon={CircleCheck} tone="plain" word="Evaluated" isSmall />);

    expect(container.firstElementChild?.className).toContain(styles.small);
  });
});

describe("FitLabel", () => {
  it.each([
    ["strong", "Strong match", "Strong"],
    ["possible", "Possible match", "Possible"],
    ["weak", "Weak match", "Weak"],
  ] as const)("shows %s with its words, and the first word when small", (fit, words, shortWord) => {
    const { container, rerender } = render(<FitLabel fit={fit} />);
    const label = container.firstElementChild as HTMLElement;
    expect(label.textContent).toBe(words);
    expect(label.className).toContain(fitStyles[fit]);
    expect(label.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");

    rerender(<FitLabel fit={fit} isSmall />);
    expect((container.firstElementChild as HTMLElement).textContent).toBe(shortWord);
    expect((container.firstElementChild as HTMLElement).className).toContain(fitStyles.small);
  });
});
