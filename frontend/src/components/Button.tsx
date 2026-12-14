import Link from "next/link";
import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./Button.module.css";

type ButtonProps = {
  // "dangerOutline": a destructive action that opens a confirmation (Delete candidate, Spec 4).
  // "accentOutline": a second accent action next to a filled one (Open PDF on mobile, Spec 4).
  // "text": a quiet action with no fill or border (View criteria, Cancel in the role form).
  variant: "primary" | "secondary" | "danger" | "dangerOutline" | "accentOutline" | "text";
  icon?: LucideIcon;
  // With isIconOnly, the children are the button's name for screen readers and are not shown.
  children: ReactNode;
  // A round button that shows only its icon (the design's 40px pill, 48px on mobile).
  isIconOnly?: boolean;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  // While a request runs: disabled, with a spinner instead of the icon (Spec 1 UI states).
  // The form announces what is happening; the spinner itself is decoration.
  isBusy?: boolean;
  // Disabled for another reason, for example Cancel while a dialog's request runs.
  isDisabled?: boolean;
  // Disabled and drawn in stone: the public form's Submit while the role information is missing
  // (S3-B13). Only that Submit passes it.
  isLocked?: boolean;
  isFullWidth?: boolean;
  // Small text, for actions inside a page or card (Spec 2 designs).
  isSmall?: boolean;
  // The 48px touch target from tablet down (below 960px), not only on mobile (Spec 4 designs).
  hasTabletTouchTarget?: boolean;
  // Names the button for screen readers when its text alone is not enough.
  ariaLabel?: string;
  // The button a dialog focuses first (components/Dialog.tsx).
  isInitialFocus?: boolean;
  // Shows the button as unavailable. It stays focusable (aria-disabled, not disabled) so keyboard
  // and screen reader users reach it and hear the explanation in the element with this id.
  unavailableReasonId?: string;
  // An element that describes the button, for example the version note of the role form.
  describedById?: string;
  // A pointer tooltip, for example the reason an unavailable button gives (S2-B21).
  title?: string;
  // A button that shows and hides a region: its state and the id of that region (Show more, D-89).
  ariaExpanded?: boolean;
  ariaControls?: string;
};

export function Button({
  variant,
  icon: Icon,
  children,
  isIconOnly = false,
  href,
  onClick,
  type = "button",
  isBusy = false,
  isDisabled = false,
  isLocked = false,
  isFullWidth = false,
  isSmall = false,
  hasTabletTouchTarget = false,
  ariaLabel,
  isInitialFocus = false,
  unavailableReasonId,
  describedById,
  title,
  ariaExpanded,
  ariaControls,
}: ButtonProps) {
  const LeadingIcon = isBusy ? LoaderCircle : Icon;
  const content = (
    <>
      {LeadingIcon && (
        <LeadingIcon aria-hidden="true" size={16} className={isBusy ? "tl-spin" : undefined} />
      )}
      {isIconOnly ? <span className="visually-hidden">{children}</span> : children}
    </>
  );
  const sizeClasses = `${isFullWidth ? styles.fullWidth : ""} ${isSmall ? styles.small : ""} ${
    hasTabletTouchTarget ? styles.tabletTouch : ""
  } ${isIconOnly ? styles.iconOnly : ""}`;
  const initialFocus = isInitialFocus ? { "data-autofocus": "" } : {};

  if (unavailableReasonId) {
    return (
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={unavailableReasonId}
        title={title}
        className={`${styles.button} ${styles.unavailable} ${sizeClasses}`}
        {...initialFocus}
      >
        {content}
      </button>
    );
  }

  const className = `tl-press ${styles.button} ${styles[variant]} ${isLocked ? styles.locked : ""} ${sizeClasses}`;

  if (href) {
    return (
      <Link href={href} className={className} aria-describedby={describedById} aria-label={ariaLabel} title={title}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isBusy || isDisabled || isLocked}
      aria-describedby={describedById}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      title={title}
      className={className}
      {...initialFocus}
    >
      {content}
    </button>
  );
}
