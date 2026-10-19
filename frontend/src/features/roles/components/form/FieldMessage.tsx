import { CircleAlert } from "lucide-react";
import styles from "./RoleForm.module.css";

type FieldMessageProps = {
  id: string;
  error?: string;
  helper?: string;
  // Skill entry errors are announced at once, because they appear while the user types.
  isAnnounced?: boolean;
};

// Under a field: its error when there is one, otherwise its helper text (the designs show one
// or the other in the same place, linked to the field with aria-describedby).
export function FieldMessage({ id, error, helper, isAnnounced = false }: FieldMessageProps) {
  if (error) {
    return (
      <span id={id} role={isAnnounced ? "alert" : undefined} className={`tl-fade-in ${styles.error}`}>
        <span className={styles.messageIconBox}>
          <CircleAlert aria-hidden="true" size={16} />
        </span>
        {error}
      </span>
    );
  }
  if (!helper) return null;
  return (
    <span id={id} className={styles.helper}>
      {helper}
    </span>
  );
}

type LengthCounterProps = {
  id: string;
  length: number;
  maxLength: number;
  formatted: string;
};

// "{n} / {max}", shown near the limit; it turns to the error color above it (S2-E17).
export function LengthCounter({ id, length, maxLength, formatted }: LengthCounterProps) {
  return (
    <span id={id} className={`${styles.counter} ${length > maxLength ? styles.counterOver : ""}`}>
      {formatted}
      <span className="visually-hidden"> characters</span>
    </span>
  );
}
