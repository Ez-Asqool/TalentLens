import { CircleAlert } from "lucide-react";
import type { Ref } from "react";
import styles from "./FormField.module.css";

type FormFieldProps = {
  id: string;
  label: string;
  type: "email" | "password" | "text";
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  error?: string;
  // Shown under the field while there is no error (the error replaces it, as in the design).
  helper?: string;
  maxLength?: number;
  // While the form is sending: the value stays visible but cannot change.
  isReadOnly?: boolean;
  inputRef?: Ref<HTMLInputElement>;
};

// A visible label, the input, and an inline error linked to it for screen readers (NFR-23).
export function FormField({
  id,
  label,
  type,
  value,
  onChange,
  autoComplete,
  error,
  helper,
  maxLength,
  isReadOnly = false,
  inputRef,
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;
  const showHelper = Boolean(helper) && !error;
  const describedBy = error ? errorId : showHelper ? helperId : undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        maxLength={maxLength}
        readOnly={isReadOnly}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={styles.input}
      />
      {showHelper && (
        <p id={helperId} className={styles.helper}>
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} className={`tl-fade-in ${styles.error}`}>
          <span className={styles.errorIconBox}>
            <CircleAlert aria-hidden="true" size={16} />
          </span>
          {error}
        </p>
      )}
    </div>
  );
}
