import { CirclePause, EyeOff, Globe, History, WifiOff } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/Button";
import {
  MAX_APPLICATIONS_LIMIT,
  MAX_EXPERIENCE_YEARS,
  MAX_ROLES_PER_USER,
  MAX_SKILLS_PER_LIST,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_DESCRIPTION_MIN_LENGTH,
  ROLE_TITLE_MAX_LENGTH,
  ROLE_TITLE_MIN_LENGTH,
  SKILL_MAX_LENGTH,
} from "@/lib/constants";
import { formatNumber } from "@/lib/numbers";
import type { FormChanges, SkillListName } from "../../form/formValues";
import { CustomCriteriaEditor } from "./CustomCriteriaEditor";
import { FieldMessage, LengthCounter } from "./FieldMessage";
import { LENGTH_COUNTER_FROM_SHARE, ROLE_FORM_IDS } from "./roleFormIds";
import { SkillListEditor } from "./SkillListEditor";
import type { RoleFormState } from "./useRoleFormState";
import styles from "./RoleForm.module.css";

type SectionProps = {
  form: RoleFormState;
  isReadOnly: boolean;
};

const DESCRIPTION_COUNTER_FROM = Math.floor(ROLE_DESCRIPTION_MAX_LENGTH * LENGTH_COUNTER_FROM_SHARE);

export function BasicsSection({ form, isReadOnly }: SectionProps) {
  const { values, messages } = form;
  const descriptionLength = values.description.length;
  const showsCounter = descriptionLength >= DESCRIPTION_COUNTER_FROM;
  const descriptionMessageId = `${ROLE_FORM_IDS.description}-message`;
  const descriptionDescribedBy = [
    ROLE_FORM_IDS.descriptionPublic,
    descriptionMessageId,
    showsCounter ? ROLE_FORM_IDS.descriptionCount : "",
    ROLE_FORM_IDS.descriptionFormat,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section aria-labelledby="role-basics-heading" className={styles.card}>
      <h2 id="role-basics-heading" className={styles.cardHeading}>
        Basics
      </h2>
      <div className={styles.field}>
        <label htmlFor={ROLE_FORM_IDS.title} className={styles.label}>
          Title
        </label>
        <input
          id={ROLE_FORM_IDS.title}
          value={values.title}
          onChange={(event) => form.setTextField("title", event.target.value)}
          readOnly={isReadOnly}
          autoComplete="off"
          placeholder="For example, Senior Backend Engineer"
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
        {/* S2-B13: the description is public; criteria are not. */}
        <span id={ROLE_FORM_IDS.descriptionPublic} className={styles.note}>
          <span className={styles.messageIconBox}>
            <Globe aria-hidden="true" size={16} className={styles.accentIcon} />
          </span>
          Shown publicly on the application page.
        </span>
        <textarea
          id={ROLE_FORM_IDS.description}
          rows={7}
          value={values.description}
          onChange={(event) => form.setTextField("description", event.target.value)}
          readOnly={isReadOnly}
          placeholder="What the role is, the team, and what the work looks like."
          aria-invalid={messages.description ? true : undefined}
          aria-describedby={descriptionDescribedBy}
          className={styles.textarea}
        />
        <div className={styles.messageRow}>
          <FieldMessage
            id={descriptionMessageId}
            error={messages.description}
            helper={`${ROLE_DESCRIPTION_MIN_LENGTH} to ${formatNumber(ROLE_DESCRIPTION_MAX_LENGTH)} characters.`}
          />
          {showsCounter && (
            <LengthCounter
              id={ROLE_FORM_IDS.descriptionCount}
              length={descriptionLength}
              maxLength={ROLE_DESCRIPTION_MAX_LENGTH}
              formatted={`${formatNumber(descriptionLength)} / ${formatNumber(ROLE_DESCRIPTION_MAX_LENGTH)}`}
            />
          )}
        </div>
        {/* S2-B17: always shown, also with an error or the counter; S3-B11 applies these rules. */}
        <span id={ROLE_FORM_IDS.descriptionFormat} className={`${styles.helper} ${styles.formatHint}`}>
          A blank line starts a new paragraph. Start a line with “- ” for a bullet.
        </span>
      </div>
    </section>
  );
}

type CriteriaSectionProps = SectionProps & {
  currentVersion: number | null;
  addCriterionRef: Ref<HTMLButtonElement>;
  onSkillAdded: (list: SkillListName, skill: string) => void;
  onSkillRemoved: (skill: string) => void;
  onCriterionAdded: () => void;
  onCriterionRemoved: (position: number) => void;
};

const SKILL_EDITORS: { list: SkillListName; inputId: string; slot: string; label: string; helper: string }[] = [
  {
    list: "requiredSkills",
    inputId: ROLE_FORM_IDS.requiredSkills,
    slot: "required_skills",
    label: "Required skills",
    helper: `1 to ${MAX_SKILLS_PER_LIST} skills, up to ${SKILL_MAX_LENGTH} characters each. Press Enter or comma to add.`,
  },
  {
    list: "preferredSkills",
    inputId: ROLE_FORM_IDS.preferredSkills,
    slot: "preferred_skills",
    label: "Preferred skills",
    helper: `Up to ${MAX_SKILLS_PER_LIST} skills. A skill can be in only one of the two lists.`,
  },
];

export function CriteriaSection({
  form,
  isReadOnly,
  currentVersion,
  addCriterionRef,
  onSkillAdded,
  onSkillRemoved,
  onCriterionAdded,
  onCriterionRemoved,
}: CriteriaSectionProps) {
  const { values, messages, entryErrors } = form;
  const yearsMessageId = `${ROLE_FORM_IDS.minimumYears}-message`;

  return (
    <section aria-labelledby="role-criteria-heading" className={styles.card}>
      <div className={styles.cardIntro}>
        <div className={styles.headingRow}>
          <h2 id="role-criteria-heading" className={styles.cardHeading}>
            Criteria
          </h2>
          {currentVersion !== null && <span className={styles.muted}>Current version {currentVersion}</span>}
        </div>
        <p className={styles.infoNote}>
          <span className={styles.messageIconBox}>
            <EyeOff aria-hidden="true" size={16} className={styles.mutedIcon} />
          </span>
          Criteria are never shown to candidates. Every application is evaluated against them.
        </p>
      </div>

      {SKILL_EDITORS.map((editor) => (
        <SkillListEditor
          key={editor.list}
          inputId={editor.inputId}
          label={editor.label}
          isOptional={editor.list === "preferredSkills"}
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
        />
      ))}

      <div className={styles.field}>
        <label htmlFor={ROLE_FORM_IDS.minimumYears} className={styles.label}>
          Minimum years of experience<span className={styles.optional}> (optional)</span>
        </label>
        <div className={styles.suffixRow}>
          <input
            id={ROLE_FORM_IDS.minimumYears}
            inputMode="numeric"
            value={values.minimumYears}
            onChange={(event) => form.setTextField("minimumYears", event.target.value)}
            readOnly={isReadOnly}
            autoComplete="off"
            aria-invalid={messages.minimum_years ? true : undefined}
            aria-describedby={yearsMessageId}
            className={`${styles.input} ${styles.numberInput}`}
          />
          <span className={styles.suffix}>years</span>
        </div>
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
      />
    </section>
  );
}

export function ApplicationsSection({ form, isReadOnly, isCreate }: SectionProps & { isCreate: boolean }) {
  const { values, messages } = form;
  const messageId = `${ROLE_FORM_IDS.maxApplications}-message`;

  return (
    <section aria-labelledby="role-applications-heading" className={styles.card}>
      <h2 id="role-applications-heading" className={styles.cardHeading}>
        Applications
      </h2>
      <div className={styles.field}>
        <label htmlFor={ROLE_FORM_IDS.maxApplications} className={styles.label}>
          Maximum applications
        </label>
        <div className={styles.suffixRow}>
          <input
            id={ROLE_FORM_IDS.maxApplications}
            inputMode="numeric"
            value={values.maxApplications}
            onChange={(event) => form.setTextField("maxApplications", event.target.value)}
            readOnly={isReadOnly}
            autoComplete="off"
            aria-invalid={messages.max_applications ? true : undefined}
            aria-describedby={messageId}
            className={`${styles.input} ${styles.numberInput}`}
          />
          <span className={styles.suffix}>applications</span>
        </div>
        <FieldMessage
          id={messageId}
          error={messages.max_applications}
          helper={`1 to ${MAX_APPLICATIONS_LIMIT}. When this number is reached, the role shows as Full.`}
        />
      </div>
      {isCreate && (
        <p className={styles.infoNote}>
          <span className={styles.messageIconBox}>
            <CirclePause aria-hidden="true" size={16} className={styles.mutedIcon} />
          </span>
          New roles start with applications turned off. Turn them on from the role page when you are ready.
        </p>
      )}
    </section>
  );
}

export type SavePhase = "idle" | "saving" | "network" | "limit" | "conflict";

type SaveBarProps = {
  isCreate: boolean;
  phase: SavePhase;
  changes: FormChanges;
  currentVersion: number | null;
  onCancel: () => void;
};

export function SaveBar({ isCreate, phase, changes, currentVersion, onCancel }: SaveBarProps) {
  const isSaving = phase === "saving";
  // Edit: Save stays unavailable until something changed, and while a conflict blocks it.
  const isBlocked = phase === "conflict" || (!isCreate && !changes.anyChanged);

  return (
    <div className={styles.saveBar}>
      <div className={styles.saveBarInner}>
        {(phase === "network" || phase === "limit") && <SaveFailure isCreate={isCreate} phase={phase} />}
        <div className={styles.saveRow}>
          {currentVersion !== null ? (
            <VersionNote changes={changes} currentVersion={currentVersion} />
          ) : (
            <span />
          )}
          <div className={styles.saveButtons}>
            <Button variant="secondary" onClick={onCancel} isDisabled={isSaving}>
              Cancel
            </Button>
            {isSaving ? (
              <Button variant="primary" type="submit" isBusy>
                {isCreate ? "Creating…" : "Saving…"}
              </Button>
            ) : isBlocked ? (
              <Button variant="primary" unavailableReasonId={ROLE_FORM_IDS.versionNote}>
                Save changes
              </Button>
            ) : (
              <Button variant="primary" type="submit" describedById={isCreate ? undefined : ROLE_FORM_IDS.versionNote}>
                {isCreate ? "Create role" : "Save changes"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SaveFailure({ isCreate, phase }: { isCreate: boolean; phase: "network" | "limit" }) {
  const title = isCreate ? "The role couldn’t be created." : "Your changes couldn’t be saved.";
  const body =
    phase === "limit"
      ? `You’re using all ${MAX_ROLES_PER_USER} roles. Delete a role to make room for a new one.`
      : "Check your connection and try again. Everything you entered is still here.";
  return (
    <div role="alert" className={styles.failure}>
      <span className={styles.bannerIconBox}>
        <WifiOff aria-hidden="true" size={16} />
      </span>
      <span className={styles.bannerText}>
        <span className={styles.bannerTitle}>{title}</span>
        <span className={styles.bannerBody}>{body}</span>
      </span>
    </div>
  );
}

// The version note of the edit form (Copy table).
function VersionNote({ changes, currentVersion }: { changes: FormChanges; currentVersion: number }) {
  const nextVersion = currentVersion + 1;
  let lead: string;
  let rest: string;
  if (changes.criteriaChanged) {
    lead = `Saving will create version ${nextVersion}.`;
    rest = "You changed the description or criteria.";
  } else if (changes.basicsChanged) {
    lead = `Saving keeps version ${currentVersion}.`;
    rest = "Changing only the title or maximum applications doesn’t create a new version.";
  } else {
    lead = `Version ${currentVersion}.`;
    rest = `Changing the description or any criteria creates version ${nextVersion}. Changing only the title or maximum applications doesn’t.`;
  }
  return (
    <span id={ROLE_FORM_IDS.versionNote} className={styles.versionNote}>
      <span className={styles.messageIconBox}>
        <History
          aria-hidden="true"
          size={16}
          className={changes.criteriaChanged ? styles.accentIcon : styles.mutedIcon}
        />
      </span>
      <span>
        <span className={styles.versionLead}>{lead}</span> {rest}
      </span>
    </span>
  );
}
