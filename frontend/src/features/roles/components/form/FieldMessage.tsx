import { CircleAlert } from "lucide-react";
import { formatNumber } from "@/lib/numbers";
import { LENGTH_COUNTER_FROM_SHARE } from "./roleFormIds";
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
  // The id of the hidden text that screen readers get, linked to the field from LENGTH_COUNTER_FROM_SHARE.
  id: string;
  length: number;
  maxLength: number;
};

// "{n} / {max}" inside the field's bottom right corner, always shown as in the design and in the
// error colour above the limit (S2-E17). It is hidden from screen readers, which would hear it on
// every change; from LENGTH_COUNTER_FROM_SHARE of the limit, a hidden "{n} / {max} characters" is
// linked to the field instead (owner decision, Day 18).
export function LengthCounter({ id, length, maxLength }: LengthCounterProps) {
  const formatted = `${formatNumber(length)} / ${formatNumber(maxLength)}`;
  return (
    <>
      <span aria-hidden="true" className={`${styles.counter} ${length > maxLength ? styles.counterOver : ""}`}>
        {formatted}
      </span>
      {isNearLengthLimit(length, maxLength) && (
        <span id={id} className="visually-hidden">
          {formatted} characters
        </span>
      )}
    </>
  );
}

export function isNearLengthLimit(length: number, maxLength: number): boolean {
  return length >= Math.floor(maxLength * LENGTH_COUNTER_FROM_SHARE);
}
