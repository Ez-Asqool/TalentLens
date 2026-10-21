import type { LucideIcon } from "lucide-react";
import styles from "./StatusLabel.module.css";

type StatusLabelProps = {
  // A pulsing dot instead of an icon marks work still running (the Processing status, Spec 4).
  icon: LucideIcon | "pulse";
  // The status word is always shown, so meaning never depends on color alone (NFR-24).
  word: string;
  tone: "default" | "muted" | "brass" | "error";
};

export function StatusLabel({ icon: Icon, word, tone }: StatusLabelProps) {
  return (
    <span className={`${styles.label} ${styles[tone]}`}>
      {Icon === "pulse" ? (
        <span aria-hidden="true" className={styles.pulse} />
      ) : (
        <Icon aria-hidden="true" size={14} className={styles.icon} />
      )}
      {word}
    </span>
  );
}
