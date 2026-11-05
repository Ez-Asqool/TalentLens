import { fireEvent, render, screen } from "@testing-library/react";
import { Upload, X } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import styles from "./Button.module.css";

// The shared Button (the design's "Button"). Colours, the pill shape, and the sizes per width are
// CSS and are checked by hand.

describe("Button variants", () => {
  it.each(["primary", "secondary", "danger", "text"] as const)("draws the %s variant", (variant) => {
    render(
      <Button variant={variant} icon={Upload}>
        Upload CVs
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Upload CVs" });
    expect(button.className).toContain(styles[variant]);
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("runs onClick", () => {
    const onClick = vi.fn();
    render(
      <Button variant="text" onClick={onClick}>
        View criteria
      </Button>,
    );

    fireEvent.click(screen.getByRole("button", { name: "View criteria" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("Button icon only", () => {
  it("shows only the icon and keeps the text as the name for screen readers", () => {
    render(
      <Button variant="secondary" icon={X} isIconOnly>
        Close
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Close" });
    expect(button.className).toContain(styles.iconOnly);
    expect(screen.getByText("Close").className).toBe("visually-hidden");
  });
});

describe("Button busy (S1-E6, S3-E15)", () => {
  it("is disabled with a spinner instead of its icon, and keeps its variant colours", () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" icon={Upload} isBusy onClick={onClick}>
        Uploading…
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Uploading…" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.className).toContain(styles.primary);
    expect(button.querySelector("svg")?.getAttribute("class")).toContain("tl-spin");

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Button locked (S3-B13)", () => {
  it("is disabled, keeps its variant, adds only the locked style, and sends nothing", () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" isLocked onClick={onClick}>
        Submit application
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Submit application" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.className).toContain(styles.primary);
    expect(button.className).toContain(styles.locked);
    expect(button.querySelector("svg")).toBeNull();

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Button unavailable", () => {
  it("stays focusable with aria-disabled and is described by its reason", () => {
    render(
      <>
        <Button variant="primary" unavailableReasonId="reason">
          Create role
        </Button>
        <p id="reason">You’re using all 5 roles.</p>
      </>,
    );

    const button = screen.getByRole("button", { name: "Create role" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.getAttribute("aria-describedby")).toBe("reason");
    expect(button.className).toContain(styles.unavailable);
  });
});
