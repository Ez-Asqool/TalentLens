import type { LucideIcon } from "lucide-react";
import styles from "./StatusLabel.module.css";

// The design's tones (TalentLens Design System, "Status and fit labels", "Role status"):
// "plain" is the white pill of a candidate fact (Processing, Evaluated, whose icon is success
// green); the tints are the role statuses (Accepting success, Paused stone, Full brass) and Failed
// (error, the only tinted candidate status).
export type StatusTone = "plain" | "success" | "stone" | "brass" | "error";

type StatusLabelProps = {
  // A pulsing dot instead of an icon marks work still running (the Processing status, Spec 4).
  icon: LucideIcon | "pulse";
  // The status word is always shown, so meaning never depends on color alone (NFR-24).
  word: string;
  tone: StatusTone;
  // The 22px label of tables and timeline rows.
  isSmall?: boolean;
};

export function StatusLabel({ icon: Icon, word, tone, isSmall = false }: StatusLabelProps) {
  return (
    <span className={`${styles.label} ${styles[tone]} ${isSmall ? styles.small : ""}`}>
      {Icon === "pulse" ? (
        <span aria-hidden="true" className={styles.pulse} />
      ) : (
        <Icon aria-hidden="true" size={14} className={styles.icon} />
      )}
      {word}
    </span>
  );
}
