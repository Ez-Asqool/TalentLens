"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { RoleNotFound } from "@/components/NotFoundStates";
import { useShellRefresh } from "@/components/ShellContext";
import { useShowToast, type ToastRequest } from "@/components/ToastStack";
import { SessionExpiredError, isNotFound } from "@/lib/api/errors";
import { useLoader } from "@/lib/useLoader";
import { deleteRole, getRole, regeneratePublicToken, setAcceptingApplications } from "../../api";
import { isAtMaximum } from "../../roleStatus";
import type { RoleDetail } from "../../types";
import { DescriptionCard, CriteriaCard, RoleHeader } from "./RoleDetails";
import { candidatesText, DeleteRoleDialog, RegenerateLinkDialog } from "./RoleDialogs";
import { ApplicationsCard, PublicLinkCard } from "./PublicLinkCard";
import { RolePageError, RolePageLoading } from "./RolePageStates";
import styles from "./RolePageView.module.css";

type OpenDialog = "delete" | "regenerate" | null;

// The role page (screen 8, Role Page.dc.html): details, criteria and version, public link and its
// status, the counter, the switch, regenerate and delete (Spec 2 UI states). Each state has
// exactly one h1 (UI-B10).
export function RolePage({ roleId }: { roleId: string }) {
  const loadRole = useCallback(() => getRole(roleId), [roleId]);
  const { state, retry, replaceData, markNotFound } = useLoader(loadRole);

  return (
    <div className={styles.page}>
      {state.kind === "loading" && <RolePageLoading />}
      {state.kind === "error" && <RolePageError onRetry={retry} />}
      {state.kind === "notFound" && <RoleNotFound />}
      {state.kind === "loaded" && (
        <LoadedRolePage role={state.data} onRoleChanged={replaceData} onRoleMissing={markNotFound} />
      )}
    </div>
  );
}

type LoadedRolePageProps = {
  role: RoleDetail;
  onRoleChanged: (role: RoleDetail) => void;
  onRoleMissing: () => void;
};

function LoadedRolePage({ role, onRoleChanged, onRoleMissing }: LoadedRolePageProps) {
  const router = useRouter();
  const showToast = useShowToast();
  // The sidebar shows the role and its status mark (UI-B2).
  const refreshSidebar = useShellRefresh();
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);
  const [busyAction, setBusyAction] = useState<"switch" | "dialog" | null>(null);
  const [hasDialogFailed, setHasDialogFailed] = useState(false);
  // One request per action, from the first press until the answer (S2-E20).
  const isSendingRef = useRef(false);

  // Runs one change at a time; a press while another change runs is ignored. A change that
  // leaves the page (delete) answers "leaving", and the action stays busy until the page changes.
  async function runOnce(
    action: "switch" | "dialog",
    change: () => Promise<"leaving" | void>,
    onFailure: () => void,
  ) {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    setBusyAction(action);
    try {
      if ((await change()) === "leaving") return;
    } catch (error) {
      if (isNotFound(error)) onRoleMissing();
      else if (!(error instanceof SessionExpiredError)) onFailure();
    }
    isSendingRef.current = false;
    setBusyAction(null);
  }

  function openActionDialog(dialog: OpenDialog) {
    setHasDialogFailed(false);
    setOpenDialog(dialog);
  }

  function toggleApplications() {
    const turnOn = !role.acceptingApplications;
    void runOnce(
      "switch",
      async () => {
        const changed = await setAcceptingApplications(role.id, turnOn);
        onRoleChanged(changed);
        refreshSidebar();
        showToast(toggleToast(changed, turnOn));
      },
      // Copy from Role Page.dc.html.
      () =>
        showToast({
          kind: "error",
          title: "Applications couldn’t be updated",
          body: "Check your connection and try again. The setting hasn’t changed.",
        }),
    );
  }

  function regenerate() {
    void runOnce(
      "dialog",
      async () => {
        const changed = await regeneratePublicToken(role.id);
        setOpenDialog(null);
        onRoleChanged(changed);
        refreshSidebar();
        showToast({ kind: "success", title: "New link created", body: "The previous link now shows the closed page." });
      },
      () => setHasDialogFailed(true),
    );
  }

  function remove() {
    void runOnce(
      "dialog",
      async () => {
        const deletedCandidates = await deleteRole(role.id);
        refreshSidebar();
        showToast({
          kind: "success",
          title: "Role deleted",
          body:
            deletedCandidates > 0
              ? `${role.title} and ${candidatesText(deletedCandidates)} were deleted.`
              : `${role.title} was deleted.`,
        });
        router.push("/roles");
        return "leaving";
      },
      () => setHasDialogFailed(true),
    );
  }

  async function copyLink(link: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(link);
      showToast({ kind: "success", title: "Link copied", body: "The link is on your clipboard." });
      return true;
    } catch {
      // Blocked by the browser (permissions, insecure page): approved Stage B copy.
      showToast({ kind: "error", title: "Couldn’t copy the link", body: "Select the link and copy it." });
      return false;
    }
  }

  const isDialogBusy = busyAction === "dialog";

  return (
    <>
      <div className="tl-enter">
        <RoleHeader role={role} onDelete={() => openActionDialog("delete")} />
      </div>
      {/* In reading order the link and the counter come first, as on tablet and phone. */}
      <div className={`tl-enter ${styles.grid}`}>
        <PublicLinkCard
          role={role}
          className={styles.areaLink}
          onCopy={copyLink}
          onRegenerate={() => openActionDialog("regenerate")}
        />
        <ApplicationsCard
          role={role}
          className={styles.areaApplications}
          isSwitchBusy={busyAction === "switch"}
          onToggle={toggleApplications}
        />
        <DescriptionCard description={role.description} className={styles.areaDescription} />
        <CriteriaCard role={role} className={styles.areaCriteria} />
      </div>
      {openDialog === "delete" && (
        <DeleteRoleDialog
          role={role}
          isBusy={isDialogBusy}
          hasFailed={hasDialogFailed}
          onCancel={() => setOpenDialog(null)}
          onConfirm={remove}
        />
      )}
      {openDialog === "regenerate" && (
        <RegenerateLinkDialog
          role={role}
          isBusy={isDialogBusy}
          hasFailed={hasDialogFailed}
          onCancel={() => setOpenDialog(null)}
          onConfirm={regenerate}
        />
      )}
    </>
  );
}

// Turned off is a neutral notice, as in Role Page.dc.html.
function toggleToast(role: RoleDetail, turnedOn: boolean): ToastRequest {
  if (!turnedOn) {
    return { kind: "notice", title: "Applications turned off", body: "The link now shows the closed page." };
  }
  const body = isAtMaximum(role.candidateCount, role.maxApplications)
    ? "The role is full, so the link still shows the closed page."
    : "Candidates can apply with the link again.";
  return { kind: "success", title: "Applications turned on", body };
}
