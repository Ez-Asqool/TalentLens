"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./Dialog.module.css";

type DialogProps = {
  // "alertdialog" for a confirmation of something that cannot be undone (delete).
  role: "dialog" | "alertdialog";
  titleId: string;
  descriptionId: string;
  // While the dialog's request runs it cannot be closed (Escape, scrim, and Close do nothing).
  isBusy?: boolean;
  // "wide": up to the content width and full screen on mobile, with no padding of its own; the
  // content lays out its own header, scroll area, and footer (the comparison popup, Spec 7).
  size?: "standard" | "wide";
  // The close button's screen-reader name when "Close" alone is not enough.
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
};

// A scroll area with tabindex="0" can be focused to scroll it with the keyboard, so it is part of
// the focus trap too.
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

// The one dialog of the app (NFR-22, architecture section 10). On open, focus moves to the
// element marked data-autofocus (Cancel or Stay in the designs); Tab and Shift+Tab stay inside;
// Escape and the scrim close it; on close, focus returns to the control that opened it.
// It is rendered into the body, so a page's entrance animation (a transform) cannot turn the
// full-screen layer into a box inside the page.
export function Dialog({
  role,
  titleId,
  descriptionId,
  isBusy = false,
  size = "standard",
  closeLabel = "Close",
  onClose,
  children,
}: DialogProps) {
  const isWide = size === "wide";
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const initialFocus =
      dialog?.querySelector<HTMLElement>("[data-autofocus]") ?? dialog?.querySelector<HTMLElement>(FOCUSABLE);
    initialFocus?.focus();
    return () => {
      // The opener can be gone, for example after the role was deleted and the page changed.
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  function requestClose() {
    if (!isBusy) onClose();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      requestClose();
      return;
    }
    if (event.key === "Tab") keepFocusInside(event);
  }

  function keepFocusInside(event: KeyboardEvent<HTMLDivElement>) {
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return createPortal(
    <div className={isWide ? `${styles.layer} ${styles.wideLayer}` : styles.layer}>
      <div aria-hidden="true" className={styles.scrim} onClick={requestClose} />
      <div
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={handleKeyDown}
        className={isWide ? `${styles.dialog} ${styles.wide}` : styles.dialog}
      >
        <button
          type="button"
          aria-label={closeLabel}
          onClick={requestClose}
          disabled={isBusy}
          className={styles.close}
        >
          <X aria-hidden="true" size={16} />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// The dialog's title and button row, styled as in the designs.
export function DialogTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className={styles.title}>
      {children}
    </h2>
  );
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}
