import { CircleAlert } from "lucide-react";
import styles from "./ApplicationForm.module.css";

type FieldMessageProps = {
  id: string;
  error: string | null;
  // Shown in the same place when there is no error.
  helper?: string;
};

// Under a field: its error, or else its helper, linked to the field with aria-describedby.
export function FieldMessage({ id, error, helper }: FieldMessageProps) {
  if (error) {
    return (
      <span id={id} className={`tl-fade-in ${styles.error}`}>
        <span className={styles.iconBox}>
          <CircleAlert aria-hidden="true" size={16} />
        </span>
        <span>{error}</span>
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
