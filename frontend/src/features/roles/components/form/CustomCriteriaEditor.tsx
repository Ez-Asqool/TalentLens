import { CircleCheck, Plus, Trash2 } from "lucide-react";
import type { Ref } from "react";
import {
  CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH,
  CUSTOM_CRITERION_NAME_MAX_LENGTH,
  MAX_CUSTOM_CRITERIA,
} from "@/lib/constants";
import type { CriterionDraft } from "../../form/formValues";
import { FieldMessage, isNearLengthLimit, LengthCounter } from "./FieldMessage";
import { ADD_CRITERION_ID, criterionFieldId } from "./roleFormIds";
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
  onBlur: (slot: string) => void;
};

const LABEL_ID = "role-criteria-label";
const HELP_ID = "role-criteria-help";

// "Custom criteria (optional)": up to MAX_CUSTOM_CRITERIA cards, each with a name and a
// description, and the dashed "Add criterion" button (docs/design/Create Role.dc.html).
export function CustomCriteriaEditor({
  criteria,
  messages,
  isReadOnly,
  addButtonRef,
  onAdd,
  onRemove,
  onChange,
  onBlur,
}: CustomCriteriaEditorProps) {
  return (
    <div role="group" aria-labelledby={LABEL_ID} aria-describedby={HELP_ID} className={styles.criteriaGroup}>
      <div className={styles.criteriaIntro}>
        <div className={styles.labelRow}>
          <span id={LABEL_ID} className={styles.label}>
            Custom criteria<span className={styles.optional}> (optional)</span>
          </span>
          <span className={styles.countPill}>
            {criteria.length} / {MAX_CUSTOM_CRITERIA}
          </span>
        </div>
        <span id={HELP_ID} className={styles.helper}>
          What skills don’t cover. Up to {MAX_CUSTOM_CRITERIA}, each with a unique name and a description.
        </span>
      </div>

      {criteria.map((criterion, position) => (
        <CriterionCard
          key={criterion.key}
          criterion={criterion}
          position={position}
          messages={messages}
          isReadOnly={isReadOnly}
          onRemove={onRemove}
          onChange={onChange}
          onBlur={onBlur}
        />
      ))}

      <AddCriterionButton
        isAtMaximum={criteria.length >= MAX_CUSTOM_CRITERIA}
        hasListError={Boolean(messages.custom_criteria)}
        isReadOnly={isReadOnly}
        buttonRef={addButtonRef}
        onAdd={onAdd}
      />
    </div>
  );
}

type AddCriterionButtonProps = {
  isAtMaximum: boolean;
  hasListError: boolean;
  isReadOnly: boolean;
  buttonRef: Ref<HTMLButtonElement>;
  onAdd: () => void;
};

// At the maximum the button stays in place, focusable and unavailable, and says why (10 / 10).
function AddCriterionButton({ isAtMaximum, hasListError, isReadOnly, buttonRef, onAdd }: AddCriterionButtonProps) {
  if (isAtMaximum) {
    return (
      <button
        ref={buttonRef}
        id={ADD_CRITERION_ID}
        type="button"
        aria-disabled="true"
        className={`${styles.addCriterion} ${styles.addCriterionFull} ${hasListError ? styles.addCriterionError : ""}`}
      >
        <CircleCheck aria-hidden="true" size={16} />
        You’ve added the maximum of {MAX_CUSTOM_CRITERIA} criteria.
      </button>
    );
  }
  return (
    <button
      ref={buttonRef}
      id={ADD_CRITERION_ID}
      type="button"
      onClick={onAdd}
      disabled={isReadOnly}
      className={`tl-press ${styles.addCriterion}`}
    >
      <Plus aria-hidden="true" size={16} />
      Add criterion
    </button>
  );
}

type CriterionCardProps = Omit<CustomCriteriaEditorProps, "criteria" | "addButtonRef" | "onAdd"> & {
  criterion: CriterionDraft;
  position: number;
};

function CriterionCard({ criterion, position, messages, isReadOnly, onRemove, onChange, onBlur }: CriterionCardProps) {
  const number = position + 1;
  const name = criterion.name.trim();
  const nameSlot = `custom_criteria.${position}.name`;
  const descriptionSlot = `custom_criteria.${position}.description`;
  const nameId = criterionFieldId(position, "name");
  const descriptionId = criterionFieldId(position, "description");
  const descriptionCountId = `${descriptionId}-count`;
  const descriptionLength = criterion.description.length;
  const descriptionDescribedBy = [
    `${descriptionId}-message`,
    isNearLengthLimit(descriptionLength, CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH) ? descriptionCountId : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <fieldset className={`tl-enter ${styles.criterion}`}>
      <legend className="visually-hidden">Criterion {number}</legend>
      <div className={styles.criterionHeader}>
        <span className={styles.criterionTitle}>
          <span aria-hidden="true" className={styles.criterionNumber}>
            {number}
          </span>
          <span className={styles.criterionName}>{name || `Criterion ${number}`}</span>
        </span>
        <button
          type="button"
          onClick={() => onRemove(position)}
          disabled={isReadOnly}
          aria-label={`Remove criterion ${number}${name ? `: ${name}` : ""}`}
          className={styles.removeCriterion}
        >
          <Trash2 aria-hidden="true" size={15} />
          <span className={styles.removeCriterionText}>Remove</span>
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
          onBlur={() => onBlur(nameSlot)}
          readOnly={isReadOnly}
          autoComplete="off"
          aria-invalid={messages[nameSlot] ? true : undefined}
          aria-describedby={`${nameId}-message`}
          className={styles.input}
        />
        <FieldMessage
          id={`${nameId}-message`}
          error={messages[nameSlot]}
          helper={`Up to ${CUSTOM_CRITERION_NAME_MAX_LENGTH} characters. Must be unique.`}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={descriptionId} className={styles.label}>
          Description
        </label>
        <div className={styles.countedField}>
          <textarea
            id={descriptionId}
            rows={3}
            value={criterion.description}
            onChange={(event) => onChange(position, "description", event.target.value)}
            onBlur={() => onBlur(descriptionSlot)}
            readOnly={isReadOnly}
            aria-invalid={messages[descriptionSlot] ? true : undefined}
            aria-describedby={descriptionDescribedBy}
            className={`${styles.textarea} ${styles.criterionTextarea}`}
          />
          <LengthCounter
            id={descriptionCountId}
            length={descriptionLength}
            maxLength={CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH}
          />
        </div>
        <FieldMessage
          id={`${descriptionId}-message`}
          error={messages[descriptionSlot]}
          helper={`Up to ${CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH} characters.`}
        />
      </div>
    </fieldset>
  );
}
