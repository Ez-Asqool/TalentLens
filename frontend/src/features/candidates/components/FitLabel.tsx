import { CircleCheck, CircleDot, CircleMinus, type LucideIcon } from "lucide-react";
import { FIT_WORDS } from "../labels";
import type { FitLabel as FitLabelCode } from "../types";
import styles from "./FitLabel.module.css";

const FIT_ICONS: Record<FitLabelCode, LucideIcon> = {
  strong: CircleCheck,
  possible: CircleDot,
  weak: CircleMinus,
};

// A pill with an icon and the words, never color alone (NFR-24). "Weak match" is neutral, not red
// (D-42). Moves to components/ when a second feature shows it (Specs 5 to 7).
export function FitLabel({ fit }: { fit: FitLabelCode }) {
  const Icon = FIT_ICONS[fit];
  return (
    <span className={`${styles.pill} ${styles[fit]}`}>
      <Icon aria-hidden="true" size={14} />
      {FIT_WORDS[fit]}
    </span>
  );
}
