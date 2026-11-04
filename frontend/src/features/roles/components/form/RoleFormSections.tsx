import { CirclePause, EyeOff, FileText, Globe, Inbox, ListChecks, type LucideIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";
import {
  DEFAULT_MAX_APPLICATIONS,
  MAX_APPLICATIONS_LIMIT,
  MAX_APPLICATIONS_QUICK_LOW,
  MAX_EXPERIENCE_YEARS,
  MAX_SKILLS_PER_LIST,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_DESCRIPTION_MIN_LENGTH,
  ROLE_TITLE_MAX_LENGTH,
  ROLE_TITLE_MIN_LENGTH,
  SKILL_MAX_LENGTH,
} from "@/lib/constants";
import { formatNumber } from "@/lib/numbers";
import { SECTION_KEYS, SECTION_LABELS, type SectionKey } from "../../form/formProgress";
import type { SkillListName } from "../../form/formValues";
import { CustomCriteriaEditor } from "./CustomCriteriaEditor";
import { FieldMessage, isNearLengthLimit, LengthCounter } from "./FieldMessage";
import { NumberStepper } from "./NumberStepper";
import { ROLE_FORM_IDS, sectionHeadingId, sectionId } from "./roleFormIds";
import { SkillListEditor } from "./SkillListEditor";
import type { RoleFormState } from "./useRoleFormState";
import styles from "./RoleForm.module.css";

type SectionProps = {
  form: RoleFormState;
  isReadOnly: boolean;
};

type SectionHeaderProps = {
  section: SectionKey;
  icon: LucideIcon;
  tone: "accent" | "brass" | "success";
  badge?: ReactNode;
  intro: string;
};

// "Step 1 of 3" is only an indicator: the form is one page with one submit (D-69). The heading
// takes focus when its step is chosen (S2-B22), so it has tabIndex -1.
function SectionHeader({ section, icon: Icon, tone, badge, intro }: SectionHeaderProps) {
  const step = SECTION_KEYS.indexOf(section) + 1;
  return (
    <div className={styles.sectionHeader}>
      <span className={`${styles.sectionIcon} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={20} />
      </span>
      <div className={styles.sectionHeaderText}>
        <span className={styles.overline}>
          Step {step} of {SECTION_KEYS.length}
        </span>
        <div className={styles.sectionHeadingRow}>
          <h2 id={sectionHeadingId(section)} tabIndex={-1} className={styles.sectionHeading}>
            {SECTION_LABELS[section]}
          </h2>
          {badge}
        </div>
        <span className={styles.helper}>{intro}</span>
      </div>
    </div>
  );
}

// "Public" and "Private" say who sees a section (S2-B13). The full reason is in the hidden text,
// so it is read, and in the title for pointer users.
function VisibilityBadge({ icon: Icon, word, reason }: { icon: LucideIcon; word: string; reason: string }) {
  return (
    <span title={reason} className={styles.visibilityBadge}>
      <Icon aria-hidden="true" size={13} />
      {word}
      <span className="visually-hidden">: {reason.charAt(0).toLowerCase() + reason.slice(1)}</span>
    </span>
  );
}

export function BasicsSection({ form, isReadOnly }: SectionProps) {
  const { values, messages } = form;
  const descriptionLength = values.description.length;
  const descriptionMessageId = `${ROLE_FORM_IDS.description}-message`;
  const descriptionDescribedBy = [
    descriptionMessageId,
    isNearLengthLimit(descriptionLength, ROLE_DESCRIPTION_MAX_LENGTH) ? ROLE_FORM_IDS.descriptionCount : "",
    ROLE_FORM_IDS.descriptionFormat,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section id={sectionId("basics")} aria-labelledby={sectionHeadingId("basics")} className={styles.card}>
      <SectionHeader
        section="basics"
        icon={FileText}
        tone="accent"
        badge={<VisibilityBadge icon={Globe} word="Public" reason="Shown on the application page" />}
        intro="What candidates see on the application page."
      />
      <div className={styles.field}>
        <label htmlFor={ROLE_FORM_IDS.title} className={styles.label}>
          Title
        </label>
        <input
          id={ROLE_FORM_IDS.title}
          value={values.title}
          onChange={(event) => form.setTextField("title", event.target.value)}
          onBlur={() => form.markTouched("title")}
          readOnly={isReadOnly}
          autoComplete="off"
          placeholder="e.g. Senior Backend Engineer"
          aria-invalid={messages.title ? true : undefined}
          aria-describedby={`${ROLE_FORM_IDS.title}-message`}
          className={styles.input}
        />
        <FieldMessage
          id={`${ROLE_FORM_IDS.title}-message`}
          error={messages.title}
          helper={`${ROLE_TITLE_MIN_LENGTH} to ${formatNumber(ROLE_TITLE_MAX_LENGTH)} characters.`}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={ROLE_FORM_IDS.description} className={styles.label}>
          Description
        </label>
        <div className={styles.countedField}>
          <textarea
            id={ROLE_FORM_IDS.description}
            rows={7}
            value={values.description}
            onChange={(event) => form.setTextField("description", event.target.value)}
            onBlur={() => form.markTouched("description")}
            readOnly={isReadOnly}
            aria-invalid={messages.description ? true : undefined}
            aria-describedby={descriptionDescribedBy}
            className={styles.textarea}
          />
          <LengthCounter
            id={ROLE_FORM_IDS.descriptionCount}
            length={descriptionLength}
            maxLength={ROLE_DESCRIPTION_MAX_LENGTH}
          />
        </div>
        <FieldMessage
          id={descriptionMessageId}
          error={messages.description}
          helper={`${ROLE_DESCRIPTION_MIN_LENGTH} to ${formatNumber(ROLE_DESCRIPTION_MAX_LENGTH)} characters.`}
        />
        {/* S2-B17: always shown, also with an error or the counter; S3-B11 applies these rules. */}
        <span id={ROLE_FORM_IDS.descriptionFormat} className={styles.helper}>
          A blank line starts a new paragraph. Start a line with “- ” for a bullet.
        </span>
      </div>
    </section>
  );
}

type CriteriaSectionProps = SectionProps & {
  addCriterionRef: Ref<HTMLButtonElement>;
  onSkillAdded: (list: SkillListName, skill: string) => void;
  onSkillRemoved: (skill: string) => void;
  onCriterionAdded: () => void;
  onCriterionRemoved: (position: number) => void;
};

const SKILL_EDITORS = [
  {
    list: "requiredSkills",
    kind: "required",
    inputId: ROLE_FORM_IDS.requiredSkills,
    slot: "required_skills",
    label: "Required skills",
    placeholder: "e.g. PostgreSQL",
    helper: `1 to ${MAX_SKILLS_PER_LIST} skills, up to ${SKILL_MAX_LENGTH} characters each. Press Enter or comma to add.`,
  },
  {
    list: "preferredSkills",
    kind: "preferred",
    inputId: ROLE_FORM_IDS.preferredSkills,
    slot: "preferred_skills",
    label: "Preferred skills",
    placeholder: "e.g. Terraform",
    helper: `Up to ${MAX_SKILLS_PER_LIST} skills. A skill can be in only one of the two lists.`,
  },
] as const;

export function CriteriaSection({
  form,
  isReadOnly,
  addCriterionRef,
  onSkillAdded,
  onSkillRemoved,
  onCriterionAdded,
  onCriterionRemoved,
}: CriteriaSectionProps) {
  const { values, messages, entryErrors } = form;
  const yearsMessageId = `${ROLE_FORM_IDS.minimumYears}-message`;

  return (
    <section id={sectionId("criteria")} aria-labelledby={sectionHeadingId("criteria")} className={styles.card}>
      <SectionHeader
        section="criteria"
        icon={ListChecks}
        tone="brass"
        badge={
          <VisibilityBadge
            icon={EyeOff}
            word="Private"
            reason="Never shown to candidates. Every application is evaluated against them."
          />
        }
        intro="What every application is evaluated against."
      />

      {SKILL_EDITORS.map((editor) => (
        <SkillListEditor
          key={editor.list}
          inputId={editor.inputId}
          kind={editor.kind}
          label={editor.label}
          placeholder={editor.placeholder}
          helper={editor.helper}
          skills={values[editor.list]}
          error={entryErrors[editor.list] ?? messages[editor.slot]}
          isEntryError={Boolean(entryErrors[editor.list])}
          isReadOnly={isReadOnly}
          onAdd={(skill) => {
            const isAdded = form.addSkill(editor.list, skill);
            if (isAdded) onSkillAdded(editor.list, skill);
            return isAdded;
          }}
          onRemove={(position) => onSkillRemoved(form.removeSkill(editor.list, position))}
          onType={() => form.clearEntryError(editor.list)}
          onBlur={() => form.markTouched(editor.slot)}
        />
      ))}

      <div className={styles.field}>
        <label htmlFor={ROLE_FORM_IDS.minimumYears} className={styles.label}>
          Minimum years of experience<span className={styles.optional}> (optional)</span>
        </label>
        <NumberStepper
          id={ROLE_FORM_IDS.minimumYears}
          value={values.minimumYears}
          min={0}
          max={MAX_EXPERIENCE_YEARS}
          canBeEmpty
          placeholder="None"
          unit="years"
          decreaseLabel="Decrease minimum years"
          increaseLabel="Increase minimum years"
          isInvalid={Boolean(messages.minimum_years)}
          describedById={yearsMessageId}
          isReadOnly={isReadOnly}
          onChange={(value) => form.setTextField("minimumYears", value)}
          onBlur={() => form.markTouched("minimum_years")}
        />
        <FieldMessage
          id={yearsMessageId}
          error={messages.minimum_years}
          helper={`Whole number from 0 to ${MAX_EXPERIENCE_YEARS}. Leave empty for no minimum.`}
        />
      </div>

      <CustomCriteriaEditor
        criteria={values.customCriteria}
        messages={messages}
        isReadOnly={isReadOnly}
        addButtonRef={addCriterionRef}
        onAdd={onCriterionAdded}
        onRemove={onCriterionRemoved}
        onChange={form.changeCriterion}
        onBlur={form.markTouched}
      />
    </section>
  );
}

const QUICK_MAXIMUMS = [MAX_APPLICATIONS_QUICK_LOW, DEFAULT_MAX_APPLICATIONS, MAX_APPLICATIONS_LIMIT];

export function ApplicationsSection({ form, isReadOnly }: SectionProps) {
  const { values, messages } = form;
  const messageId = `${ROLE_FORM_IDS.maxApplications}-message`;
  const typedMaximum = values.maxApplications.trim();

  return (
    <section
      id={sectionId("applications")}
      aria-labelledby={sectionHeadingId("applications")}
      className={styles.card}
    >
      <SectionHeader
        section="applications"
        icon={Inbox}
        tone="success"
        intro="How many people can apply before the role is full."
      />
      <div className={styles.field}>
        <label htmlFor={ROLE_FORM_IDS.maxApplications} className={styles.label}>
          Maximum applications
        </label>
        <div className={styles.maximumRow}>
          <NumberStepper
            id={ROLE_FORM_IDS.maxApplications}
            value={values.maxApplications}
            min={1}
            max={MAX_APPLICATIONS_LIMIT}
            canBeEmpty={false}
            unit="applications"
            decreaseLabel="Decrease maximum applications"
            increaseLabel="Increase maximum applications"
            isInvalid={Boolean(messages.max_applications)}
            describedById={messageId}
            isReadOnly={isReadOnly}
            onChange={(value) => form.setTextField("maxApplications", value)}
            onBlur={() => form.markTouched("max_applications")}
          />
          <div role="group" aria-label="Quick values" className={styles.quickValues}>
            {QUICK_MAXIMUMS.map((quickValue) => (
              <button
                key={quickValue}
                type="button"
                aria-pressed={typedMaximum === String(quickValue)}
                aria-label={`${quickValue} applications`}
                disabled={isReadOnly}
                onClick={() => form.setTextField("maxApplications", String(quickValue))}
                className={styles.quickValue}
              >
                {quickValue}
              </button>
            ))}
          </div>
        </div>
        <FieldMessage
          id={messageId}
          error={messages.max_applications}
          helper={`1 to ${MAX_APPLICATIONS_LIMIT}. When this number is reached, the role shows as Full.`}
        />
      </div>
      <p className={styles.pausedCallout}>
        <span className={styles.messageIconBox}>
          <CirclePause aria-hidden="true" size={16} />
        </span>
        <span>New roles start with applications turned off. Turn them on from the role page when you are ready.</span>
      </p>
    </section>
  );
}
