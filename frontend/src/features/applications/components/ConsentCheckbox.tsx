import { Check } from "lucide-react";
import { useId } from "react";
import { COPY } from "../messages";
import styles from "./ApplicationForm.module.css";
import { FieldMessage } from "./FieldMessage";

type ConsentCheckboxProps = {
  isChecked: boolean;
  error: string | null;
  isBusy: boolean;
  onToggle: () => void;
};

// The consent checkbox (S3-AC26, NFR-12). The whole row is the click target; the box is a button
// with checkbox semantics, labelled by the consent text (design).
export function ConsentCheckbox({ isChecked, error, isBusy, onToggle }: ConsentCheckboxProps) {
  const id = useId();
  const textId = `${id}-text`;
  const messageId = `${id}-message`;

  return (
    <div className={styles.field}>
      <div
        onClick={isBusy ? undefined : onToggle}
        className={`${styles.consentRow} ${error ? styles.consentRowError : ""}`}
      >
        <span className={styles.checkboxBox}>
          <button
            type="button"
            role="checkbox"
            aria-checked={isChecked}
            aria-required="true"
            aria-invalid={error ? true : undefined}
            aria-labelledby={textId}
            aria-describedby={error ? messageId : undefined}
            disabled={isBusy}
            // The row's click handler toggles; the button's own click bubbles up to it.
            className={`${styles.checkbox} ${isChecked ? styles.checkboxChecked : ""} ${error ? styles.checkboxError : ""}`}
          >
            <Check aria-hidden="true" size={12} className={styles.checkMark} />
          </button>
        </span>
        <span id={textId} className={styles.consentText}>
          {COPY.consent}
        </span>
      </div>
      <FieldMessage id={messageId} error={error} />
    </div>
  );
}
