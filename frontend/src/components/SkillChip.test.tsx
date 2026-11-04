import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SkillChip } from "./SkillChip";
import styles from "./SkillChip.module.css";

// Skill chips of the role form and the criteria views (the design's "Skill chip variants").

describe("SkillChip", () => {
  it("shows the skill in the tint of its kind", () => {
    const { container: required } = render(<SkillChip skill="Go" kind="required" />);
    const { container: preferred } = render(<SkillChip skill="gRPC" kind="preferred" />);

    expect(required.firstElementChild?.className).toContain(styles.required);
    expect(preferred.firstElementChild?.className).toContain(styles.preferred);
    expect(screen.getByText("Go")).toBeTruthy();
  });

  it("is read only without onRemove", () => {
    render(<SkillChip skill="PostgreSQL" kind="required" />);

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("has a real Remove button named after the skill", () => {
    const onRemove = vi.fn();
    render(<SkillChip skill="Distributed systems" kind="required" onRemove={onRemove} />);

    const remove = screen.getByRole("button", { name: "Remove Distributed systems" });
    expect(remove.getAttribute("type")).toBe("button");
    expect(remove.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");

    fireEvent.click(remove);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("disables its Remove button while the form saves", () => {
    const onRemove = vi.fn();
    render(<SkillChip skill="Go" kind="required" onRemove={onRemove} isDisabled />);

    const remove = screen.getByRole("button", { name: "Remove Go" }) as HTMLButtonElement;
    fireEvent.click(remove);

    expect(remove.disabled).toBe(true);
    expect(onRemove).not.toHaveBeenCalled();
  });

  it("has a small read-only size", () => {
    const { container } = render(<SkillChip skill="Go" kind="required" isSmall />);

    expect(container.firstElementChild?.className).toContain(styles.small);
  });
});
