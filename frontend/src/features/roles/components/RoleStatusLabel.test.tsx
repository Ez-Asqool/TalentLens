import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import styles from "@/components/StatusLabel.module.css";
import { RoleStatusLabel } from "./RoleStatusLabel";

// The interface says "Paused" for the API value `disabled` (S2-B18, D-67); one hue per status.
describe("RoleStatusLabel", () => {
  it.each([
    ["accepting", "Accepting", styles.success],
    ["disabled", "Paused", styles.stone],
    ["full", "Full", styles.brass],
  ] as const)("shows %s as %s", (status, word, tone) => {
    const { container } = render(<RoleStatusLabel status={status} />);

    expect(screen.getByText(word)).toBeTruthy();
    expect(container.firstElementChild?.className).toContain(tone);
  });
});
