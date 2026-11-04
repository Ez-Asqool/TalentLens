import { X } from "lucide-react";
import styles from "./SkillChip.module.css";

// Required skills in the accent tint, preferred skills in the brass tint (the design's "Skill chip
// variants"). The kind is also in the list heading, so the colour is never the only signal.
export type SkillKind = "required" | "preferred";

type SkillChipProps = {
  skill: string;
  kind: SkillKind;
  // With onRemove the chip has a real "Remove {skill}" button (the role form); without it the
  // chip is read only (the criteria view, the overview panel).
  onRemove?: () => void;
  // The 22px read-only chip of the overview panel.
  isSmall?: boolean;
  // The Remove button while the form saves (the role form keeps its values but locks them).
  isDisabled?: boolean;
};

export function SkillChip({ skill, kind, onRemove, isSmall = false, isDisabled = false }: SkillChipProps) {
  return (
    <span className={`${styles.chip} ${styles[kind]} ${isSmall ? styles.small : ""} ${onRemove ? styles.removable : ""}`}>
      {skill}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={isDisabled}
          aria-label={`Remove ${skill}`}
          className={styles.remove}
        >
          <X aria-hidden="true" size={14} />
        </button>
      )}
    </span>
  );
}
