import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./StateBlock.module.css";

type StateBlockProps = {
  icon: LucideIcon;
  tone: "accent" | "error";
  title: string;
  description: string;
  // A short brass hairline under the icon, used by empty states in the design.
  showRule?: boolean;
  // Error states are announced as soon as they appear.
  isAlert?: boolean;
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
  children,
}: StateBlockProps) {
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.block}`}>
      <span className={`${styles.iconBox} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={22} />
      </span>
      {showRule && <span aria-hidden="true" className={styles.rule} />}
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.description}>{description}</p>
      <div className={styles.actions}>{children}</div>
    </section>
  );
}
