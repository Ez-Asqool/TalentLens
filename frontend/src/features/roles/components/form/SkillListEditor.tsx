import { useState, type KeyboardEvent } from "react";
import { SkillChip, type SkillKind } from "@/components/SkillChip";
import { MAX_SKILLS_PER_LIST } from "@/lib/constants";
import { FieldMessage } from "./FieldMessage";
import styles from "./RoleForm.module.css";

type SkillListEditorProps = {
  inputId: string;
  kind: SkillKind;
  label: string;
  placeholder: string;
  helper: string;
  skills: string[];
  error?: string;
  // Entry errors appear while typing and are announced; list errors appear after blur or submit.
  isEntryError: boolean;
  isReadOnly: boolean;
  // Adds the typed skill; returns false when it was refused (the editor keeps the text).
  onAdd: (skill: string) => boolean;
  onRemove: (position: number) => void;
  onType: () => void;
  onBlur: () => void;
};

const TRAILING_COMMAS = /,+$/;

// A skill list (docs/design/Create Role.dc.html): the input, its message, then the chips. Enter
// or a comma adds the typed skill, Backspace in an empty input removes the last chip, and each
// chip has a real "Remove {skill}" button. Required and preferred chips have their own tints.
export function SkillListEditor({
  inputId,
  kind,
  label,
  placeholder,
  helper,
  skills,
  error,
  isEntryError,
  isReadOnly,
  onAdd,
  onRemove,
  onType,
  onBlur,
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
      <div className={styles.labelRow}>
        <label htmlFor={inputId} className={styles.label}>
          {label}
          {kind === "preferred" && <span className={styles.optional}> (optional)</span>}
        </label>
        <span aria-label={`${skills.length} of ${MAX_SKILLS_PER_LIST}`} className={styles.countPill}>
          {skills.length} / {MAX_SKILLS_PER_LIST}
        </span>
      </div>
      <input
        id={inputId}
        value={typed}
        onChange={(event) => handleChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={onBlur}
        readOnly={isReadOnly}
        autoComplete="off"
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageId}
        className={styles.input}
      />
      <FieldMessage id={messageId} error={error} helper={helper} isAnnounced={isEntryError} />
      {skills.length > 0 && (
        <ul aria-label={label} className={styles.chipList}>
          {skills.map((skill, position) => (
            <li key={`${skill}-${position}`} className={styles.chipItem}>
              <SkillChip skill={skill} kind={kind} onRemove={() => onRemove(position)} isDisabled={isReadOnly} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
