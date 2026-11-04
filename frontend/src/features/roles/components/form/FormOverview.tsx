import {
  Briefcase,
  Check,
  CircleCheck,
  CircleDashed,
  CirclePlus,
  GitCommitHorizontal,
  Inbox,
  ListChecks,
  Pencil,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties, MouseEvent } from "react";
import { Button } from "@/components/Button";
import { SkillChip } from "@/components/SkillChip";
import {
  SECTION_KEYS,
  sectionsDoneText,
  type Readiness,
  type SectionKey,
  type SummaryRow,
  type SummaryRowKey,
} from "../../form/formProgress";
import type { FormChanges } from "../../form/formValues";
import { ROLE_FORM_IDS, sectionId } from "./roleFormIds";
import styles from "./RoleFormOverview.module.css";

export type SectionStep = {
  key: SectionKey;
  label: string;
  isCurrent: boolean;
  isDone: boolean;
  errorCount: number;
};

function errorsText(count: number): string {
  return `${count} ${count === 1 ? "error" : "errors"}`;
}

function stepName(step: SectionStep, number: number): string {
  if (step.errorCount > 0) return `${number}. ${step.label}, ${errorsText(step.errorCount)}`;
  return `${number}. ${step.label}${step.isDone ? ", complete" : ""}`;
}

type SectionNavProps = {
  steps: SectionStep[];
  variant: "panel" | "strip";
  onChoose: (section: SectionKey) => void;
};

// The step indicator (S2-B22): the section in view is the current step, a done section shows a
// check, a section with errors shows a red dot and, in the panel, the count. The state is in the
// link's name too, never in colour alone (NFR-24).
export function SectionNav({ steps, variant, onChoose }: SectionNavProps) {
  function choose(event: MouseEvent<HTMLAnchorElement>, section: SectionKey) {
    event.preventDefault();
    onChoose(section);
  }

  return (
    <nav aria-label="Form sections" className={variant === "panel" ? styles.panelNav : styles.stripNav}>
      {steps.map((step, index) => (
        <a
          key={step.key}
          href={`#${sectionId(step.key)}`}
          onClick={(event) => choose(event, step.key)}
          aria-current={step.isCurrent ? "step" : undefined}
          aria-label={stepName(step, index + 1)}
          className={styles.step}
          data-current={step.isCurrent || undefined}
        >
          <span
            aria-hidden="true"
            className={styles.stepTile}
            data-state={step.errorCount > 0 ? "error" : step.isDone ? "done" : step.isCurrent ? "current" : undefined}
          >
            {step.isDone ? <Check size={variant === "panel" ? 14 : 12} /> : index + 1}
            {step.errorCount > 0 && <span className={styles.stepErrorDot} />}
          </span>
          <span className={styles.stepLabel}>{step.label}</span>
          {variant === "panel" && step.errorCount > 0 && (
            <span aria-hidden="true" className={styles.stepErrors}>
              {errorsText(step.errorCount)}
            </span>
          )}
        </a>
      ))}
    </nav>
  );
}

const READINESS_ICONS: Record<Readiness["kind"], LucideIcon> = {
  conflict: TriangleAlert,
  noChanges: Pencil,
  missing: CircleDashed,
  ready: CircleCheck,
};

// The readiness line of S2-B22. It is the reason an unavailable Save gives (aria-describedby).
export function ReadinessLine({ readiness, isSingleLine = false }: { readiness: Readiness; isSingleLine?: boolean }) {
  const Icon = READINESS_ICONS[readiness.kind];
  return (
    <p id={ROLE_FORM_IDS.readiness} className={styles.readiness} data-kind={readiness.kind}>
      <span className={styles.iconBox}>
        <Icon aria-hidden="true" size={16} />
      </span>
      <span className={`${styles.readinessText} ${isSingleLine ? styles.singleLine : ""}`}>
        <strong className={styles.readinessLead}>{readiness.lead}</strong>
        {readiness.rest}
      </span>
    </p>
  );
}

// What saving an edit does to the version (S2-B4, Copy table).
export function versionNoteParts(changes: FormChanges, currentVersion: number): { lead: string; rest: string } {
  const nextVersion = currentVersion + 1;
  if (changes.criteriaChanged) {
    return { lead: `Saving will create version ${nextVersion}.`, rest: "You changed the description or criteria." };
  }
  if (changes.basicsChanged) {
    return {
      lead: `Saving keeps version ${currentVersion}.`,
      rest: "Changing only the title or maximum applications doesn’t create a new version.",
    };
  }
  return {
    lead: `Version ${currentVersion}.`,
    rest: `Changing the description or any criteria creates version ${nextVersion}. Changing only the title or maximum applications doesn’t.`,
  };
}

type VersionNoteProps = {
  changes: FormChanges;
  currentVersion: number;
  variant: "panel" | "inline";
};

export function VersionNote({ changes, currentVersion, variant }: VersionNoteProps) {
  const { lead, rest } = versionNoteParts(changes, currentVersion);
  return (
    <p id={ROLE_FORM_IDS.versionNote} className={variant === "panel" ? styles.versionNote : styles.versionNoteInline}>
      {variant === "inline" && (
        <span className={styles.iconBox} data-accent={changes.criteriaChanged || undefined}>
          <GitCommitHorizontal aria-hidden="true" size={16} />
        </span>
      )}
      <span>
        <strong className={styles.versionLead}>{lead}</strong> {rest}
      </span>
    </p>
  );
}

export type SaveState = {
  isCreate: boolean;
  isSaving: boolean;
  // A conflict, or an edit with no change: Save stays focusable but unavailable (S2-B24).
  isBlocked: boolean;
  // The version note describes Save in Edit, when this layout shows it.
  hasVersionNote: boolean;
};

type SaveActionsProps = SaveState & {
  variant: "panel" | "bar";
  onCancel: () => void;
};

// Create role or Save changes, then Cancel. The busy button is disabled, so a second click sends
// nothing (S2-E20).
export function SaveActions({ isCreate, isSaving, isBlocked, hasVersionNote, variant, onCancel }: SaveActionsProps) {
  const isPanel = variant === "panel";
  const label = isCreate ? "Create role" : "Save changes";
  let primary;
  if (isSaving) {
    primary = (
      <Button variant="primary" type="submit" isBusy isFullWidth={isPanel}>
        {isCreate ? "Creating…" : "Saving…"}
      </Button>
    );
  } else if (isBlocked) {
    primary = (
      <Button variant="primary" unavailableReasonId={ROLE_FORM_IDS.readiness} isFullWidth={isPanel}>
        {label}
      </Button>
    );
  } else {
    primary = (
      <Button
        variant="primary"
        type="submit"
        isFullWidth={isPanel}
        describedById={hasVersionNote ? ROLE_FORM_IDS.versionNote : undefined}
      >
        {label}
      </Button>
    );
  }

  return (
    <div className={isPanel ? styles.panelActions : styles.barActions}>
      {isPanel && primary}
      <Button variant="text" onClick={onCancel} isDisabled={isSaving} isFullWidth={isPanel}>
        Cancel
      </Button>
      {!isPanel && <span className={styles.barPrimary}>{primary}</span>}
    </div>
  );
}

const SUMMARY_ICONS: Record<SummaryRowKey, LucideIcon> = {
  requiredSkills: CircleCheck,
  preferredSkills: CirclePlus,
  minimumYears: Briefcase,
  customCriteria: ListChecks,
  maxApplications: Inbox,
};

// "How applications will be evaluated": the live summary of the criteria (desktop only).
function EvaluationSummary({ rows }: { rows: SummaryRow[] }) {
  return (
    <div className={styles.summary}>
      <h2 className={styles.summaryHeading}>How applications will be evaluated</h2>
      <dl className={styles.summaryList}>
        {rows.map((row) => {
          const Icon = SUMMARY_ICONS[row.key];
          return (
            <div key={row.key} className={styles.summaryRow}>
              <div className={styles.summaryLine}>
                <dt className={styles.summaryLabel}>
                  <Icon aria-hidden="true" size={14} />
                  {row.label}
                </dt>
                <dd className={styles.summaryValue} data-set={row.isSet || undefined}>
                  {row.value}
                </dd>
              </div>
              {row.chips.length > 0 && (
                <dd className={styles.summaryChips}>
                  {row.chips.map((chip) => (
                    <SkillChip key={chip} skill={chip} kind="required" isSmall />
                  ))}
                  {row.moreText && <span className={styles.summaryMore}>{row.moreText}</span>}
                </dd>
              )}
              {row.names && <dd className={styles.summaryNames}>{row.names}</dd>}
            </div>
          );
        })}
      </dl>
    </div>
  );
}

type FormOverviewProps = {
  steps: SectionStep[];
  summary: SummaryRow[];
  readiness: Readiness;
  save: SaveState;
  versionNote: { changes: FormChanges; currentVersion: number } | null;
  onChooseSection: (section: SectionKey) => void;
  onCancel: () => void;
};

// The sticky side panel on desktop (D-69): progress, the steps, the summary, the readiness, and
// the actions.
export function FormOverview({ steps, summary, readiness, save, versionNote, onChooseSection, onCancel }: FormOverviewProps) {
  const doneCount = steps.filter((step) => step.isDone).length;
  const progressStyle = { "--tl-progress": doneCount / SECTION_KEYS.length } as CSSProperties;

  return (
    <aside aria-label="Form overview" className={styles.panel}>
      <div className={styles.progress}>
        <span className={styles.progressText}>{sectionsDoneText(doneCount)}</span>
        <span
          role="progressbar"
          aria-label="Sections done"
          aria-valuemin={0}
          aria-valuemax={SECTION_KEYS.length}
          aria-valuenow={doneCount}
          className={styles.progressTrack}
        >
          <span className={styles.progressFill} style={progressStyle} />
        </span>
      </div>
      <SectionNav steps={steps} variant="panel" onChoose={onChooseSection} />
      <EvaluationSummary rows={summary} />
      <div className={styles.panelFooter}>
        <ReadinessLine readiness={readiness} />
        {versionNote && <VersionNote {...versionNote} variant="panel" />}
        <SaveActions {...save} variant="panel" onCancel={onCancel} />
      </div>
    </aside>
  );
}
