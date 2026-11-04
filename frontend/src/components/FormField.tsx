import { CircleAlert } from "lucide-react";
import type { ReactNode, Ref } from "react";
import styles from "./FormField.module.css";

type FormFieldProps = {
  id: string;
  label: string;
  type: "email" | "password" | "text";
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoComplete: string;
  // An example value only; the label always names the field (NFR-23).
  placeholder?: string;
  error?: string;
  // Ids of other elements that describe the field, read after the error (for example a hidden
  // description, or a list rendered as children).
  descriptionIds?: string[];
  // Shown under the error, for example the password checklist.
  children?: ReactNode;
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
  onBlur,
  autoComplete,
  placeholder,
  error,
  descriptionIds = [],
  children,
  maxLength,
  isReadOnly = false,
  inputRef,
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const describedByIds = error ? [errorId, ...descriptionIds] : descriptionIds;
  const describedBy = describedByIds.length > 0 ? describedByIds.join(" ") : undefined;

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
        onBlur={onBlur}
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={maxLength}
        readOnly={isReadOnly}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={styles.input}
      />
      {error && (
        <p id={errorId} className={`tl-fade-in ${styles.error}`}>
          <span className={styles.errorIconBox}>
            <CircleAlert aria-hidden="true" size={16} />
          </span>
          {error}
        </p>
      )}
      {children}
    </div>
  );
}
