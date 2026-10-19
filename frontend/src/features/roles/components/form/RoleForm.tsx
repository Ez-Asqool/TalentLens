"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronRight, CircleAlert, GitCompareArrows, RefreshCw } from "lucide-react";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Toast";
import { ApiError, SessionExpiredError, UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { createRole, getRole, updateRole } from "../../api";
import { roleContentFromValues, type SkillListName } from "../../form/formValues";
import type { RoleDetail } from "../../types";
import { LeaveDialog } from "./LeaveDialog";
import { criterionFieldId, elementIdForSlot, ROLE_FORM_IDS } from "./roleFormIds";
import { ApplicationsSection, BasicsSection, CriteriaSection, SaveBar, type SavePhase } from "./RoleFormSections";
import { useLeaveGuard } from "./useLeaveGuard";
import { useRoleFormState } from "./useRoleFormState";
import styles from "./RoleForm.module.css";

type RoleFormProps =
  | { mode: "create" }
  | {
      mode: "edit";
      role: RoleDetail;
      // The role was deleted elsewhere while the form was open: the page shows Not found.
      onRoleMissing: () => void;
    };

const LIST_NAMES: Record<SkillListName, string> = {
  requiredSkills: "Required skills",
  preferredSkills: "Preferred skills",
};

function summaryText(count: number): string {
  return `${count} ${count === 1 ? "field needs" : "fields need"} changes before this role can be saved.`;
}

// Create role and Edit role (screens 6 and 7): one form, two modes (Spec 2, Copy table).
export function RoleForm(props: RoleFormProps) {
  const isCreate = props.mode === "create";
  const [savedRole, setSavedRole] = useState<RoleDetail | null>(isCreate ? null : props.role);
  const form = useRoleFormState(savedRole);
  const [phase, setPhase] = useState<SavePhase>("idle");
  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);
  // Set when the user chose to leave (or saved): the guard stops asking.
  const [isLeaving, setIsLeaving] = useState(false);
  const [announcement, announce] = usePoliteAnnouncement();
  const router = useRouter();
  const showToast = useToast();
  // One request at a time, from the first click until the answer (S2-E20).
  const isSendingRef = useRef(false);
  const addCriterionRef = useRef<HTMLButtonElement>(null);
  // An element to focus once it is on the page (a criterion row that was just added).
  const pendingFocusIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (pendingFocusIdRef.current === null) return;
    document.getElementById(pendingFocusIdRef.current)?.focus();
    pendingFocusIdRef.current = null;
  });

  const isSaving = phase === "saving";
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

  function focusFirst(slots: string[]) {
    const elementId = elementIdForSlot(slots[0]);
    if (elementId) document.getElementById(elementId)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSendingRef.current || phase === "conflict") return;
    if (!isCreate && !form.changes.anyChanged) return;

    const slots = form.checkBeforeSend();
    if (slots.length > 0) {
      announce(summaryText(slots.length));
      focusFirst(slots);
      return;
    }

    isSendingRef.current = true;
    setPhase("saving");
    try {
      const content = roleContentFromValues(form.values);
      const saved = savedRole
        ? await updateRole(savedRole.id, content, savedRole.editRevision)
        : await createRole(content);
      showSavedToast(saved);
      leaveTo(`/roles/${saved.id}`);
    } catch (error) {
      isSendingRef.current = false;
      handleSaveError(error);
    }
  }

  function showSavedToast(saved: RoleDetail) {
    if (!savedRole) {
      showToast({ title: "Role created", body: "Its public link is ready on the role page." });
      return;
    }
    const isNewVersion = saved.currentVersion > savedRole.currentVersion;
    showToast({
      title: "Changes saved",
      body: isNewVersion
        ? `Version ${saved.currentVersion} is now the current version.`
        : `Still version ${saved.currentVersion}.`,
    });
  }

  function handleSaveError(error: unknown) {
    if (error instanceof SessionExpiredError) {
      setPhase("idle");
      return;
    }
    const kind = error instanceof ApiError ? error.kind : "unexpected";
    if (kind === "not_found" && props.mode === "edit") {
      props.onRoleMissing();
      return;
    }
    if (kind === "edit_conflict") return setPhase("conflict");
    if (kind === "role_limit_reached") return setPhase("limit");
    if (kind === "validation_failed" && error instanceof ApiError) {
      // The backend refused what the form's own check let through (Stage B note 5).
      const slots = form.showServerErrors(error.fields);
      if (slots.length > 0) {
        setPhase("idle");
        announce(summaryText(slots.length));
        focusFirst(slots);
        return;
      }
    }
    setPhase("network");
  }

  async function reload() {
    if (!savedRole) return;
    try {
      const latest = await getRole(savedRole.id);
      setSavedRole(latest);
      form.resetTo(latest);
      setPhase("idle");
      showToast({ title: "Role reloaded", body: "You’re now editing the latest version." });
    } catch (error) {
      if (error instanceof ApiError && error.kind === "not_found" && props.mode === "edit") {
        props.onRoleMissing();
        return;
      }
      if (!(error instanceof SessionExpiredError)) showToast({ title: UNEXPECTED_ERROR_MESSAGE });
    }
  }

  function removeCriterion(position: number) {
    form.removeCriterion(position);
    announce(`Criterion ${position + 1} removed.`);
    // The removed row held the focus; it moves to "Add criterion" so it is not lost.
    addCriterionRef.current?.focus();
  }

  function addCriterion() {
    pendingFocusIdRef.current = criterionFieldId(form.values.customCriteria.length, "name");
    form.addCriterion();
  }

  const showsSummary = form.errorSlots.length > 0 && phase !== "saving";

  return (
    <form noValidate onSubmit={submit} aria-labelledby={ROLE_FORM_IDS.heading} aria-busy={isSaving}>
      <span aria-live="polite" className="visually-hidden">
        {announcement}
      </span>
      <div className={styles.page}>
        <div className={`tl-enter ${styles.content}`}>
          <FormHeader isCreate={isCreate} savedRole={savedRole} />
          {phase === "conflict" && <ConflictNotice onReload={reload} />}
          {showsSummary && <ErrorSummary count={form.errorSlots.length} />}
          <BasicsSection form={form} isReadOnly={isSaving} />
          <CriteriaSection
            form={form}
            isReadOnly={isSaving}
            currentVersion={savedRole?.currentVersion ?? null}
            addCriterionRef={addCriterionRef}
            onSkillAdded={(list, skill) => announce(`${skill} added to ${LIST_NAMES[list]}.`)}
            onSkillRemoved={(skill) => announce(`${skill} removed.`)}
            onCriterionAdded={addCriterion}
            onCriterionRemoved={removeCriterion}
          />
          <ApplicationsSection form={form} isReadOnly={isSaving} isCreate={isCreate} />
        </div>
      </div>
      <SaveBar
        isCreate={isCreate}
        phase={phase}
        changes={form.changes}
        currentVersion={savedRole?.currentVersion ?? null}
        onCancel={cancel}
      />
      {leaveTarget !== null && <LeaveDialog onStay={() => setLeaveTarget(null)} onLeave={() => leaveTo(leaveTarget)} />}
    </form>
  );
}

function FormHeader({ isCreate, savedRole }: { isCreate: boolean; savedRole: RoleDetail | null }) {
  const crumbs = savedRole
    ? [
        { text: "Roles", href: "/roles" },
        { text: savedRole.title, href: `/roles/${savedRole.id}` },
        { text: "Edit", href: null },
      ]
    : [
        { text: "Roles", href: "/roles" },
        { text: "Create role", href: null },
      ];

  return (
    <div className={styles.header}>
      <nav aria-label="Breadcrumb">
        <ol className={styles.breadcrumb}>
          {crumbs.map((crumb, position) => (
            <li key={crumb.text} className={styles.crumb}>
              {position > 0 && <ChevronRight aria-hidden="true" size={12} />}
              {crumb.href ? (
                <Link href={crumb.href} className={styles.crumbLink}>
                  {crumb.text}
                </Link>
              ) : (
                <span aria-current="page" className={styles.crumbCurrent}>
                  {crumb.text}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <h1 id={ROLE_FORM_IDS.heading} className={styles.heading}>
        {isCreate ? "Create role" : "Edit role"}
      </h1>
      <p className={styles.subtitle}>
        {isCreate
          ? "Describe the role and set the criteria every application is evaluated against."
          : "Changes apply to new evaluations. Earlier versions stay in History."}
      </p>
    </div>
  );
}

// S2-B12: brass, not red, because nothing the user typed is invalid (design assumptions).
function ConflictNotice({ onReload }: { onReload: () => void }) {
  return (
    <div role="alert" className={styles.conflict}>
      <div className={styles.bannerMain}>
        <span className={styles.bannerIconBox}>
          <GitCompareArrows aria-hidden="true" size={16} />
        </span>
        <span className={styles.bannerText}>
          <span className={styles.bannerTitle}>This role changed since you opened it. Reload to continue.</span>
          <span className={styles.bannerBody}>
            Reloading shows the latest saved version. Edits you made on this page will be lost.
          </span>
        </span>
      </div>
      <Button variant="secondary" icon={RefreshCw} onClick={onReload} isSmall>
        Reload
      </Button>
    </div>
  );
}

function ErrorSummary({ count }: { count: number }) {
  return (
    <div className={styles.summary}>
      <span className={styles.bannerIconBox}>
        <CircleAlert aria-hidden="true" size={16} />
      </span>
      <span className={styles.summaryText}>{summaryText(count)}</span>
    </div>
  );
}
