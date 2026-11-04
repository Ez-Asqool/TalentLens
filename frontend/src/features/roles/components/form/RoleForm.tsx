"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { CircleAlert, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { useShellRefresh } from "@/components/ShellContext";
import { useShowToast } from "@/components/ToastStack";
import { ApiError, SessionExpiredError, UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import { MAX_ROLES_PER_USER } from "@/lib/constants";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { createRole, getRole, updateRole } from "../../api";
import {
  doneSections,
  errorCountsBySection,
  readinessOf,
  SECTION_KEYS,
  SECTION_LABELS,
  summaryRows,
} from "../../form/formProgress";
import { roleContentFromValues, type SkillListName } from "../../form/formValues";
import type { RoleDetail } from "../../types";
import { DiscardDialog } from "./DiscardDialog";
import { FloatingActionBar, SectionStrip } from "./FormMobileChrome";
import { FormOverview, VersionNote, versionNoteParts, type SaveState, type SectionStep } from "./FormOverview";
import { criterionFieldId, criterionNumberOfSlot, elementIdForSlot, ROLE_FORM_IDS } from "./roleFormIds";
import { ApplicationsSection, BasicsSection, CriteriaSection } from "./RoleFormSections";
import { useLeaveGuard } from "./useLeaveGuard";
import { useRoleFormState } from "./useRoleFormState";
import { useSectionInView } from "./useSectionInView";
import styles from "./RoleForm.module.css";

type RoleFormProps =
  | { mode: "create" }
  | {
      mode: "edit";
      role: RoleDetail;
      // The role was deleted elsewhere while the form was open: the page shows Not found.
      onRoleMissing: () => void;
    };

type SavePhase = "idle" | "saving" | "conflict";

const LIST_NAMES: Record<SkillListName, string> = {
  requiredSkills: "Required skills",
  preferredSkills: "Preferred skills",
};

const SAVE_FAILED_BODY = "Check your connection and try again. Everything you entered is still here.";

function summaryText(count: number): string {
  return `${count} ${count === 1 ? "field needs" : "fields need"} changes before this role can be saved.`;
}

// Create role and Edit role (screens 6 and 7): one page, two modes (S2-B22 to S2-B24, D-69,
// docs/design/Create Role.dc.html).
export function RoleForm(props: RoleFormProps) {
  const isCreate = props.mode === "create";
  const [savedRole, setSavedRole] = useState<RoleDetail | null>(isCreate ? null : props.role);
  const form = useRoleFormState(savedRole);
  const [phase, setPhase] = useState<SavePhase>("idle");
  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);
  // Set when the user chose to leave (or saved): the guard stops asking.
  const [isLeaving, setIsLeaving] = useState(false);
  const [announcement, announce] = usePoliteAnnouncement();
  const [currentSection, chooseSection] = useSectionInView();
  const layout = useScreenLayout();
  const router = useRouter();
  const showToast = useShowToast();
  const refreshSidebar = useShellRefresh();
  // One request at a time, from the first click until the answer (S2-E20).
  const isSendingRef = useRef(false);
  const addCriterionRef = useRef<HTMLButtonElement>(null);
  // An element to focus once it is on the page (the error summary, a criterion just added).
  const pendingFocusIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (pendingFocusIdRef.current === null) return;
    document.getElementById(pendingFocusIdRef.current)?.focus();
    pendingFocusIdRef.current = null;
  });

  const isSaving = phase === "saving";
  const isConflict = phase === "conflict";
  const returnPath = savedRole ? `/roles/${savedRole.id}` : "/roles";
  useLeaveGuard(form.changes.anyChanged && !isSaving && !isLeaving, setLeaveTarget);

  function leaveTo(path: string) {
    setIsLeaving(true);
    setLeaveTarget(null);
    router.push(path);
  }

  function cancel() {
    if (form.changes.anyChanged) setLeaveTarget(returnPath);
    else router.push(returnPath);
  }

  function showErrorSummary(count: number) {
    announce(summaryText(count));
    pendingFocusIdRef.current = ROLE_FORM_IDS.errorSummary;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSendingRef.current || isConflict) return;
    if (!isCreate && !form.changes.anyChanged) return;

    const slots = form.checkBeforeSend();
    if (slots.length > 0) {
      showErrorSummary(slots.length);
      return;
    }

    isSendingRef.current = true;
    setPhase("saving");
    try {
      const content = roleContentFromValues(form.values);
      const saved = savedRole
        ? await updateRole(savedRole.id, content, savedRole.editRevision)
        : await createRole(content);
      // A new role, a new title, or a new version changes the sidebar (UI-B2).
      refreshSidebar();
      showSavedToast(saved);
      leaveTo(`/roles/${saved.id}`);
    } catch (error) {
      isSendingRef.current = false;
      handleSaveError(error);
    }
  }

  function showSavedToast(saved: RoleDetail) {
    if (!savedRole) {
      showToast({ kind: "success", title: "Role created", body: "Its public link is ready on the role page." });
      return;
    }
    const isNewVersion = saved.currentVersion > savedRole.currentVersion;
    showToast({
      kind: "success",
      title: "Changes saved",
      body: isNewVersion
        ? `Version ${saved.currentVersion} is now the current version.`
        : `Still version ${saved.currentVersion}.`,
    });
  }

  function handleSaveError(error: unknown) {
    setPhase("idle");
    if (error instanceof SessionExpiredError) return;
    const kind = error instanceof ApiError ? error.kind : "unexpected";
    if (kind === "not_found" && props.mode === "edit") return props.onRoleMissing();
    if (kind === "edit_conflict") return setPhase("conflict");
    const failedTitle = isCreate ? "The role couldn’t be created." : "Your changes couldn’t be saved.";
    if (kind === "role_limit_reached") {
      showToast({
        kind: "error",
        title: failedTitle,
        body: `You’re using all ${MAX_ROLES_PER_USER} roles. Delete a role to make room for a new one.`,
      });
      return;
    }
    if (kind === "validation_failed" && error instanceof ApiError) {
      // The backend refused what the form's own check let through (Stage B note 5).
      const slots = form.showServerErrors(error.fields);
      if (slots.length > 0) return showErrorSummary(slots.length);
    }
    // Nothing the user entered is lost (S2-E19).
    showToast({ kind: "error", title: failedTitle, body: SAVE_FAILED_BODY });
  }

  async function reload() {
    if (!savedRole) return;
    try {
      const latest = await getRole(savedRole.id);
      setSavedRole(latest);
      form.resetTo(latest);
      setPhase("idle");
      showToast({ kind: "notice", title: "Role reloaded", body: "You’re now editing the latest version." });
    } catch (error) {
      if (error instanceof ApiError && error.kind === "not_found" && props.mode === "edit") {
        props.onRoleMissing();
        return;
      }
      if (!(error instanceof SessionExpiredError)) showToast({ kind: "error", title: UNEXPECTED_ERROR_MESSAGE });
    }
  }

  function removeCriterion(position: number) {
    form.removeCriterion(position);
    announce(`Criterion ${position + 1} removed.`);
    // The removed card held the focus; it moves to "Add criterion" so it is not lost.
    addCriterionRef.current?.focus();
  }

  function addCriterion() {
    pendingFocusIdRef.current = criterionFieldId(form.values.customCriteria.length, "name");
    form.addCriterion();
  }

  const shownErrorCounts = errorCountsBySection(form.errorSlots);
  const done = doneSections({
    values: form.values,
    errorSlots: form.invalidSlots,
    isChanged: form.changes.anyChanged,
  });
  const steps: SectionStep[] = SECTION_KEYS.map((key) => ({
    key,
    label: SECTION_LABELS[key],
    isCurrent: currentSection === key,
    isDone: done[key],
    errorCount: shownErrorCounts[key],
  }));
  const readiness = readinessOf({
    values: form.values,
    isCreate,
    isConflict,
    isChanged: form.changes.anyChanged,
  });
  const isDesktop = layout === "desktop";
  const currentVersion = savedRole?.currentVersion ?? null;
  const save: SaveState = {
    isCreate,
    isSaving,
    isBlocked: isConflict || (!isCreate && !form.changes.anyChanged),
    hasVersionNote: currentVersion !== null && !isConflict,
  };
  const versionNote =
    currentVersion !== null && !isConflict ? { changes: form.changes, currentVersion } : null;
  const showsSummary = form.isSubmitted && form.errorSlots.length > 0 && !isSaving;

  return (
    <div className={styles.page}>
      <div className={`tl-enter ${styles.intro}`}>
        <PageHeader
          title={isCreate ? "Create role" : "Edit role"}
          context={savedRole?.title}
          titleId={ROLE_FORM_IDS.heading}
        />
        <p className={styles.subtitle}>
          {isCreate
            ? "Describe the role and set the criteria every application is evaluated against."
            : "Changes apply to new evaluations. Earlier versions stay in History."}
        </p>
      </div>
      {!isDesktop && <SectionStrip steps={steps} onChoose={chooseSection} />}
      <form
        noValidate
        onSubmit={submit}
        aria-labelledby={ROLE_FORM_IDS.heading}
        aria-busy={isSaving}
        className={`tl-enter ${styles.layout}`}
      >
        <span aria-live="polite" className="visually-hidden">
          {announcement}
        </span>
        <div className={styles.column}>
          {isConflict && <ConflictBanner onReload={reload} />}
          {showsSummary && <ErrorSummary slots={form.errorSlots} messages={form.messages} />}
          <BasicsSection form={form} isReadOnly={isSaving} />
          <CriteriaSection
            form={form}
            isReadOnly={isSaving}
            addCriterionRef={addCriterionRef}
            onSkillAdded={(list, skill) => announce(`${skill} added to ${LIST_NAMES[list]}.`)}
            onSkillRemoved={(skill) => announce(`${skill} removed.`)}
            onCriterionAdded={addCriterion}
            onCriterionRemoved={removeCriterion}
          />
          <ApplicationsSection form={form} isReadOnly={isSaving} />
          {!isDesktop && currentVersion !== null && (
            <VersionNote changes={form.changes} currentVersion={currentVersion} variant="inline" />
          )}
        </div>
        {isDesktop ? (
          <FormOverview
            steps={steps}
            summary={summaryRows(form.values)}
            readiness={readiness}
            save={save}
            versionNote={versionNote}
            onChooseSection={chooseSection}
            onCancel={cancel}
          />
        ) : (
          <FloatingActionBar
            readiness={readiness}
            save={{ ...save, hasVersionNote: currentVersion !== null }}
            versionLead={
              layout === "tablet" && versionNote && form.changes.anyChanged
                ? versionNoteParts(form.changes, versionNote.currentVersion).lead
                : null
            }
            isPhone={layout === "mobile"}
            onCancel={cancel}
          />
        )}
      </form>
      {leaveTarget !== null && (
        <DiscardDialog
          isCreate={isCreate}
          onKeepEditing={() => setLeaveTarget(null)}
          onDiscard={() => leaveTo(leaveTarget)}
        />
      )}
    </div>
  );
}

// S2-B12, S2-B24: brass, not red, because nothing the user typed is invalid.
function ConflictBanner({ onReload }: { onReload: () => void }) {
  return (
    <div role="alert" className={styles.conflict}>
      <span className={styles.bannerMain}>
        <span className={styles.bannerIconBox}>
          <TriangleAlert aria-hidden="true" size={18} />
        </span>
        <span className={styles.bannerText}>
          <span className={styles.bannerTitle}>This role changed since you opened it. Reload to continue.</span>
          <span className={styles.bannerBody}>
            Reloading shows the latest saved version. Edits you made on this page will be lost.
          </span>
        </span>
      </span>
      <Button variant="secondary" icon={RefreshCw} onClick={onReload} isSmall>
        Reload
      </Button>
    </div>
  );
}

// S2-B23: after a failed submit, focused, with a link to each field in error. No role="alert":
// the focus reads it, and the polite live region says it once (as on Sign up, S1-B14).
function ErrorSummary({ slots, messages }: { slots: string[]; messages: Record<string, string> }) {
  function focusField(event: MouseEvent<HTMLAnchorElement>, elementId: string) {
    event.preventDefault();
    document.getElementById(elementId)?.focus();
  }

  return (
    <div id={ROLE_FORM_IDS.errorSummary} tabIndex={-1} className={styles.errorSummary}>
      <span className={styles.bannerIconBox}>
        <CircleAlert aria-hidden="true" size={18} />
      </span>
      <div className={styles.bannerText}>
        <span className={styles.bannerTitle}>{summaryText(slots.length)}</span>
        <ul className={styles.errorLinks}>
          {slots.map((slot) => {
            const elementId = elementIdForSlot(slot) ?? ROLE_FORM_IDS.title;
            const criterionNumber = criterionNumberOfSlot(slot);
            const text = criterionNumber ? `Criterion ${criterionNumber}: ${messages[slot]}` : messages[slot];
            return (
              <li key={slot}>
                <a href={`#${elementId}`} onClick={(event) => focusField(event, elementId)} className={styles.errorLink}>
                  {text}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
