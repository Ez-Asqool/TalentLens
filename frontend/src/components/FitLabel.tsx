import { CircleCheck, CircleDot, CircleMinus, type LucideIcon } from "lucide-react";
import styles from "./FitLabel.module.css";

// Codes of "Strong match", "Possible match", "Weak match". The backend derives the label from the
// score (D-22, Spec 5); it is never stored.
export type FitLabelCode = "strong" | "possible" | "weak";

export const FIT_WORDS: Record<FitLabelCode, string> = {
  strong: "Strong match",
  possible: "Possible match",
  weak: "Weak match",
};

// The small label of tables and timeline rows says only the first word (the design).
export const FIT_SHORT_WORDS: Record<FitLabelCode, string> = {
  strong: "Strong",
  possible: "Possible",
  weak: "Weak",
};

// Also used by the fit heading of the Score card and the score chip of Candidate details.
export const FIT_ICONS: Record<FitLabelCode, LucideIcon> = {
  strong: CircleCheck,
  possible: CircleDot,
  weak: CircleMinus,
};

// A tinted pill with an icon and the words, never color alone (NFR-24). The tints are the score
// tones through --tl-fit-*: Strong green, Possible orange, Weak red (S5-B26, D-64 amendment).
// Shown by the lists, the evaluation panel, and the comparison.
export function FitLabel({ fit, isSmall = false }: { fit: FitLabelCode; isSmall?: boolean }) {
  const Icon = FIT_ICONS[fit];
  return (
    <span className={`${styles.pill} ${styles[fit]} ${isSmall ? styles.small : ""}`}>
      <Icon aria-hidden="true" size={14} className={styles.icon} />
      {isSmall ? FIT_SHORT_WORDS[fit] : FIT_WORDS[fit]}
    </span>
  );
}
