import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./StateBlock.module.css";

type StateBlockProps = {
  icon: LucideIcon;
  tone: "accent" | "error" | "muted";
  title: string;
  // Left out when the design shows the title alone (Spec 6: "No candidates were evaluated…").
  description?: string;
  // A short brass hairline under the icon, used by empty states in the design.
  showRule?: boolean;
  // Error states are announced as soon as they appear.
  isAlert?: boolean;
  // A page that shows only this block (for example Not found) gives its title the h1.
  isPageHeading?: boolean;
  // A block inside a section with its own h2 gives its title the h3.
  isSectionHeading?: boolean;
  // Without the card frame, for a state that stands on the page (Not found).
  isPlain?: boolean;
  // The actions; a state that only informs has none.
  children?: ReactNode;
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
  isSectionHeading = false,
  isPlain = false,
  children,
}: StateBlockProps) {
  const Heading = isPageHeading ? "h1" : isSectionHeading ? "h3" : "h2";
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.block} ${isPlain ? styles.plain : ""}`}>
      <span className={`${styles.iconBox} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={22} />
      </span>
      {showRule && <span aria-hidden="true" className={styles.rule} />}
      {/* The page's one h1 is in the page-title style; a state inside a page keeps its own (UI-B10). */}
      <Heading className={isPageHeading ? styles.pageTitle : styles.title}>{title}</Heading>
      {description && <p className={styles.description}>{description}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </section>
  );
}
