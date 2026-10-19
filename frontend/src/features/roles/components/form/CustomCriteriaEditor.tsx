import { Plus, Trash2 } from "lucide-react";
import type { Ref } from "react";
import {
  CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH,
  CUSTOM_CRITERION_NAME_MAX_LENGTH,
  MAX_CUSTOM_CRITERIA,
} from "@/lib/constants";
import { formatNumber } from "@/lib/numbers";
import type { CriterionDraft } from "../../form/formValues";
import { FieldMessage, LengthCounter } from "./FieldMessage";
import { ADD_CRITERION_ID, criterionFieldId, LENGTH_COUNTER_FROM_SHARE } from "./roleFormIds";
import styles from "./RoleForm.module.css";

type CustomCriteriaEditorProps = {
  criteria: CriterionDraft[];
  // Messages by slot, for example "custom_criteria.1.name".
  messages: Record<string, string>;
  isReadOnly: boolean;
  addButtonRef: Ref<HTMLButtonElement>;
  onAdd: () => void;
  onRemove: (position: number) => void;
  onChange: (position: number, part: "name" | "description", value: string) => void;
};

const LABEL_ID = "role-criteria-label";
const HELP_ID = "role-criteria-help";
const MAXIMUM_ID = "role-criteria-maximum";
const DESCRIPTION_COUNTER_FROM = Math.floor(CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH * LENGTH_COUNTER_FROM_SHARE);

// "Custom criteria (optional)": up to MAX_CUSTOM_CRITERIA rows, each with a name and a
// description (Copy table).
export function CustomCriteriaEditor({
  criteria,
  messages,
  isReadOnly,
  addButtonRef,
  onAdd,
  onRemove,
  onChange,
}: CustomCriteriaEditorProps) {
  const isAtMaximum = criteria.length >= MAX_CUSTOM_CRITERIA;

  return (
    <div role="group" aria-labelledby={LABEL_ID} aria-describedby={HELP_ID} className={styles.criteriaGroup}>
      <div className={styles.field}>
        <div className={styles.labelRow}>
          <span id={LABEL_ID}>
            Custom criteria<span className={styles.optional}> (optional)</span>
          </span>
          <span className={styles.labelCount}>
            {criteria.length} / {MAX_CUSTOM_CRITERIA}
          </span>
        </div>
        <span id={HELP_ID} className={styles.helper}>
          What skills don’t cover. Up to {MAX_CUSTOM_CRITERIA}, each with a unique name and a description.
        </span>
      </div>

      {criteria.map((criterion, position) => (
        <CriterionRow
          key={criterion.key}
          criterion={criterion}
          position={position}
          messages={messages}
          isReadOnly={isReadOnly}
          onRemove={onRemove}
          onChange={onChange}
        />
      ))}

      <div className={styles.addCriterion}>
        {isAtMaximum ? (
          <>
            <button
              ref={addButtonRef}
              id={ADD_CRITERION_ID}
              type="button"
              aria-disabled="true"
              aria-describedby={MAXIMUM_ID}
              className={`${styles.smallButton} ${styles.smallButtonUnavailable}`}
            >
              <Plus aria-hidden="true" size={16} />
              Add criterion
            </button>
            <span id={MAXIMUM_ID} className={messages.custom_criteria ? styles.errorText : styles.helper}>
              You’ve added the maximum of {MAX_CUSTOM_CRITERIA} criteria.
            </span>
          </>
        ) : (
          <button
            ref={addButtonRef}
            id={ADD_CRITERION_ID}
            type="button"
            onClick={onAdd}
            disabled={isReadOnly}
            className={`tl-press ${styles.smallButton}`}
          >
            <Plus aria-hidden="true" size={16} />
            Add criterion
          </button>
        )}
      </div>
    </div>
  );
}

type CriterionRowProps = Omit<CustomCriteriaEditorProps, "criteria" | "addButtonRef" | "onAdd"> & {
  criterion: CriterionDraft;
  position: number;
};

function CriterionRow({ criterion, position, messages, isReadOnly, onRemove, onChange }: CriterionRowProps) {
  const number = position + 1;
  const nameId = criterionFieldId(position, "name");
  const descriptionId = criterionFieldId(position, "description");
  const nameError = messages[`custom_criteria.${position}.name`];
  const descriptionError = messages[`custom_criteria.${position}.description`];
  const descriptionLength = criterion.description.length;
  const removeLabel = `Remove criterion ${number}${criterion.name.trim() ? `: ${criterion.name.trim()}` : ""}`;

  return (
    <div role="group" aria-label={`Criterion ${number}`} className={`tl-enter ${styles.criterion}`}>
      <div className={styles.criterionHeader}>
        <span className={styles.overline}>Criterion {number}</span>
        <button
          type="button"
          onClick={() => onRemove(position)}
          disabled={isReadOnly}
          aria-label={removeLabel}
          className={styles.ghostButton}
        >
          <Trash2 aria-hidden="true" size={16} />
          Remove
        </button>
      </div>
      <div className={styles.field}>
        <label htmlFor={nameId} className={styles.label}>
          Name
        </label>
        <input
          id={nameId}
          value={criterion.name}
          onChange={(event) => onChange(position, "name", event.target.value)}
          readOnly={isReadOnly}
          autoComplete="off"
          placeholder="For example, Production ownership"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={`${nameId}-message`}
          className={styles.input}
        />
        <FieldMessage
          id={`${nameId}-message`}
          error={nameError}
          helper={`Up to ${CUSTOM_CRITERION_NAME_MAX_LENGTH} characters. Must be unique.`}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={descriptionId} className={styles.label}>
          Description
        </label>
        <textarea
          id={descriptionId}
          rows={3}
          value={criterion.description}
          onChange={(event) => onChange(position, "description", event.target.value)}
          readOnly={isReadOnly}
          placeholder="What a strong application shows for this criterion."
          aria-invalid={descriptionError ? true : undefined}
          aria-describedby={`${descriptionId}-message`}
          className={styles.textarea}
        />
        <div className={styles.messageRow}>
          <FieldMessage
            id={`${descriptionId}-message`}
            error={descriptionError}
            helper={`Up to ${CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH} characters.`}
          />
          {descriptionLength >= DESCRIPTION_COUNTER_FROM && (
            <LengthCounter
              id={`${descriptionId}-count`}
              length={descriptionLength}
              maxLength={CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH}
              formatted={`${formatNumber(descriptionLength)} / ${formatNumber(CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH)}`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
