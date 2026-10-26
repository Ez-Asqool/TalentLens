import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialog, DialogTitle } from "./Dialog";
import styles from "./Dialog.module.css";

// The app's one dialog (NFR-22). The confirmations of Specs 2 and 4 use the defaults; the
// comparison popup of Spec 7 adds the wide size and its own close label. The defaults must stay
// exactly as they were.

type HostProps = {
  size?: "standard" | "wide";
  closeLabel?: string;
  isBusy?: boolean;
  onClose?: () => void;
};

function Host({ size, closeLabel, isBusy, onClose = vi.fn() }: HostProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      {isOpen && (
        <Dialog
          role="dialog"
          titleId="test-title"
          descriptionId="test-description"
          size={size}
          closeLabel={closeLabel}
          isBusy={isBusy}
          onClose={() => {
            onClose();
            setIsOpen(false);
          }}
        >
          <DialogTitle id="test-title">Test dialog</DialogTitle>
          <p id="test-description">Text</p>
          <div tabIndex={0} role="region" aria-label="Scroll area">
            Long content
          </div>
          <button type="button" data-autofocus="">
            Stay
          </button>
        </Dialog>
      )}
    </>
  );
}

function open(props: HostProps = {}) {
  render(<Host {...props} />);
  const opener = screen.getByRole("button", { name: "Open" });
  opener.focus();
  fireEvent.click(opener);
  return { opener, dialog: screen.getByRole("dialog", { name: "Test dialog" }) };
}

describe("Dialog defaults (the existing confirmations)", () => {
  it("has the Close button, the standard size, and focuses the marked button", () => {
    const { dialog } = open();

    expect(within(dialog).getByRole("button", { name: "Close" })).toBeTruthy();
    expect(dialog.className).toBe(styles.dialog);
    expect(dialog.parentElement?.className).toBe(styles.layer);
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-describedby")).toBe("test-description");
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Stay" }));
  });

  it("closes with Escape, the Close button, and the scrim, and returns focus to the opener", () => {
    const onClose = vi.fn();
    const { opener, dialog } = open({ onClose });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);

    fireEvent.click(opener);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    fireEvent.click(opener);
    fireEvent.click(document.querySelector(`.${styles.scrim}`) as HTMLElement);

    expect(onClose).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cannot be closed while busy", () => {
    const onClose = vi.fn();
    const { dialog } = open({ onClose, isBusy: true });

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(onClose).not.toHaveBeenCalled();
    expect((within(dialog).getByRole("button", { name: "Close" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps Tab inside, including a focusable scroll area", () => {
    const { dialog } = open();
    const close = within(dialog).getByRole("button", { name: "Close" });
    const stay = within(dialog).getByRole("button", { name: "Stay" });

    stay.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(stay);

    // The scroll area is between them, so Tab from it is not wrapped.
    const scrollArea = within(dialog).getByRole("region", { name: "Scroll area" });
    scrollArea.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(scrollArea);
  });
});

describe("Dialog wide (the comparison popup, Spec 7)", () => {
  it("uses the wide size and the given close label", () => {
    const { dialog } = open({ size: "wide", closeLabel: "Close comparison" });

    expect(dialog.className).toBe(`${styles.dialog} ${styles.wide}`);
    expect(dialog.parentElement?.className).toBe(`${styles.layer} ${styles.wideLayer}`);
    expect(within(dialog).getByRole("button", { name: "Close comparison" })).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Close" })).toBeNull();
  });
});
