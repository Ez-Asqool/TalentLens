import type { LucideIcon } from "lucide-react";
import styles from "./StatusLabel.module.css";

type StatusLabelProps = {
  icon: LucideIcon;
  // The status word is always shown, so meaning never depends on color alone (NFR-24).
  word: string;
  tone: "default" | "muted" | "brass";
};

export function StatusLabel({ icon: Icon, word, tone }: StatusLabelProps) {
  return (
    <span className={`${styles.label} ${styles[tone]}`}>
      <Icon aria-hidden="true" size={14} className={styles.icon} />
      {word}
    </span>
  );
}
