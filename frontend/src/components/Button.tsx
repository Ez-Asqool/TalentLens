import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./Button.module.css";

type ButtonProps = {
  variant: "primary" | "secondary";
  icon: LucideIcon;
  children: ReactNode;
  href?: string;
  onClick?: () => void;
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
  unavailableReasonId,
}: ButtonProps) {
  const content = (
    <>
      <Icon aria-hidden="true" size={16} />
      {children}
    </>
  );

  if (unavailableReasonId) {
    return (
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={unavailableReasonId}
        className={`${styles.button} ${styles.unavailable}`}
      >
        {content}
      </button>
    );
  }

  const className = `tl-press ${styles.button} ${styles[variant]}`;

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}
