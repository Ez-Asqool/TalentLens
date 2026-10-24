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

const FIT_ICONS: Record<FitLabelCode, LucideIcon> = {
  strong: CircleCheck,
  possible: CircleDot,
  weak: CircleMinus,
};

// A pill with an icon and the words, never color alone (NFR-24). "Weak match" is neutral, not red
// (D-42). Shown by the candidate list and the evaluation panel (Specs 4 and 5).
export function FitLabel({ fit }: { fit: FitLabelCode }) {
  const Icon = FIT_ICONS[fit];
  return (
    <span className={`${styles.pill} ${styles[fit]}`}>
      <Icon aria-hidden="true" size={14} />
      {FIT_WORDS[fit]}
    </span>
  );
}
