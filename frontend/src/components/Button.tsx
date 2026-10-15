import Link from "next/link";
import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./Button.module.css";

type ButtonProps = {
  variant: "primary" | "secondary";
  icon?: LucideIcon;
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  // While a request runs: disabled, with a spinner instead of the icon (Spec 1 UI states).
  // The form announces what is happening; the spinner itself is decoration.
  isBusy?: boolean;
  isFullWidth?: boolean;
  // Shows the button as unavailable. It stays focusable (aria-disabled, not disabled) so keyboard
  // and screen reader users reach it and hear the explanation in the element with this id.
  unavailableReasonId?: string;
};

export function Button({
  variant,
  icon: Icon,
  children,
  href,
  onClick,
  type = "button",
  isBusy = false,
  isFullWidth = false,
  unavailableReasonId,
}: ButtonProps) {
  const LeadingIcon = isBusy ? LoaderCircle : Icon;
  const content = (
    <>
      {LeadingIcon && (
        <LeadingIcon aria-hidden="true" size={16} className={isBusy ? "tl-spin" : undefined} />
      )}
      {children}
    </>
  );
  const widthClass = isFullWidth ? styles.fullWidth : "";

  if (unavailableReasonId) {
    return (
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={unavailableReasonId}
        className={`${styles.button} ${styles.unavailable} ${widthClass}`}
      >
        {content}
      </button>
    );
  }

  const className = `tl-press ${styles.button} ${styles[variant]} ${widthClass}`;

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} disabled={isBusy} className={className}>
      {content}
    </button>
  );
}
