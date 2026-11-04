import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import styles from "@/components/StatusLabel.module.css";
import { CandidateStatusLabel } from "./CandidateStatusLabel";

// Processing and Evaluated are white pills; Failed is the only tinted candidate status (design).
describe("CandidateStatusLabel", () => {
  it.each([
    ["processing", "Processing", styles.plain],
    ["evaluated", "Evaluated", styles.plain],
    ["failed", "Failed", styles.error],
  ] as const)("shows %s as %s", (status, word, tone) => {
    const { container } = render(<CandidateStatusLabel status={status} />);

    expect(screen.getByText(word)).toBeTruthy();
    expect(container.firstElementChild?.className).toContain(tone);
  });
});
