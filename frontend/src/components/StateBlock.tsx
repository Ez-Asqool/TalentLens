import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./StateBlock.module.css";

type StateBlockProps = {
  icon: LucideIcon;
  tone: "accent" | "error" | "muted";
  title: string;
  description: string;
  // A short brass hairline under the icon, used by empty states in the design.
  showRule?: boolean;
  // Error states are announced as soon as they appear.
  isAlert?: boolean;
  // A page that shows only this block (for example Not found) gives its title the h1.
  isPageHeading?: boolean;
  // Without the card frame, for a state that stands on the page (Not found).
  isPlain?: boolean;
  children: ReactNode;
};

// The centered block for an empty or error state of a list or details screen.
export function StateBlock({
  icon: Icon,
  tone,
  title,
  description,
  showRule = false,
  isAlert = false,
  isPageHeading = false,
  isPlain = false,
  children,
}: StateBlockProps) {
  const Heading = isPageHeading ? "h1" : "h2";
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.block} ${isPlain ? styles.plain : ""}`}>
      <span className={`${styles.iconBox} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={22} />
      </span>
      {showRule && <span aria-hidden="true" className={styles.rule} />}
      <Heading className={styles.title}>{title}</Heading>
      <p className={styles.description}>{description}</p>
      <div className={styles.actions}>{children}</div>
    </section>
  );
}
