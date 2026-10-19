import { X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { MAX_SKILLS_PER_LIST } from "@/lib/constants";
import { FieldMessage } from "./FieldMessage";
import styles from "./RoleForm.module.css";

type SkillListEditorProps = {
  inputId: string;
  label: string;
  isOptional: boolean;
  helper: string;
  skills: string[];
  error?: string;
  // Entry errors appear while typing and are announced; list errors appear after a submit.
  isEntryError: boolean;
  isReadOnly: boolean;
  // Adds the typed skill; returns false when it was refused (the editor keeps the text).
  onAdd: (skill: string) => boolean;
  onRemove: (position: number) => void;
  onType: () => void;
};

const TRAILING_COMMAS = /,+$/;

// A skill list as chips. Enter or a comma adds the typed skill, Backspace in an empty input
// removes the last chip, and each chip has a remove button (Copy table: "Remove {skill}").
export function SkillListEditor({
  inputId,
  label,
  isOptional,
  helper,
  skills,
  error,
  isEntryError,
  isReadOnly,
  onAdd,
  onRemove,
  onType,
}: SkillListEditorProps) {
  const [typed, setTyped] = useState("");
  const messageId = `${inputId}-message`;

  function addTyped(text: string) {
    const skill = text.replace(TRAILING_COMMAS, "").trim();
    if (skill && onAdd(skill)) setTyped("");
  }

  function handleChange(text: string) {
    setTyped(text);
    onType();
    if (text.endsWith(",")) addTyped(text);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (isReadOnly) return;
    if (event.key === "Enter") {
      event.preventDefault();
      addTyped(typed);
    } else if (event.key === "Backspace" && typed === "" && skills.length > 0) {
      onRemove(skills.length - 1);
    }
  }

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.labelRow}>
        <span>
          {label}
          {isOptional && <span className={styles.optional}> (optional)</span>}
        </span>
        <span className={styles.labelCount}>
          {skills.length} / {MAX_SKILLS_PER_LIST}
        </span>
      </label>
      <div className={`${styles.chipBox} ${error ? styles.chipBoxError : ""} ${isReadOnly ? styles.readOnlyBox : ""}`}>
        {skills.map((skill, position) => (
          <span key={`${skill}-${position}`} className={styles.chip}>
            {skill}
            <button
              type="button"
              aria-label={`Remove ${skill}`}
              onClick={() => onRemove(position)}
              disabled={isReadOnly}
              className={styles.chipRemove}
            >
              <X aria-hidden="true" size={12} />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          value={typed}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          readOnly={isReadOnly}
          autoComplete="off"
          placeholder="Add a skill"
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className={styles.chipInput}
        />
      </div>
      <FieldMessage id={messageId} error={error} helper={helper} isAnnounced={isEntryError} />
    </div>
  );
}
