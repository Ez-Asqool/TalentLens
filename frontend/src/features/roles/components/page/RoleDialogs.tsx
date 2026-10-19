import { CircleAlert, FileCheck, Link2Off, Minus, ToggleRight } from "lucide-react";
import { Button } from "@/components/Button";
import { Dialog, DialogActions, DialogTitle } from "@/components/Dialog";
import { UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import type { RoleDetail } from "../../types";
import styles from "./RolePage.module.css";

export function candidatesText(count: number): string {
  return count === 1 ? "1 candidate" : `${count} candidates`;
}

type ActionDialogProps = {
  role: RoleDetail;
  isBusy: boolean;
  // The request failed: the dialog stays open with the approved generic message (Stage B).
  hasFailed: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

const DELETE_TITLE_ID = "delete-role-title";
const DELETE_DESCRIPTION_ID = "delete-role-description";

// "Delete {title}?" with the exact number of candidates that will be deleted (S2-B10, S2-E16).
// Cancel gets focus first; the confirm button repeats the count (design assumptions).
export function DeleteRoleDialog({ role, isBusy, hasFailed, onCancel, onConfirm }: ActionDialogProps) {
  const count = role.candidateCount;
  const versions = role.currentVersion === 1 ? "1 criteria version" : `All ${role.currentVersion} criteria versions`;
  const deletedItems = [
    "The role and its public link",
    versions,
    ...(count > 0 ? [candidatesText(count), "Their evaluations", "Their CV files"] : []),
  ];

  return (
    <Dialog
      role="alertdialog"
      titleId={DELETE_TITLE_ID}
      descriptionId={DELETE_DESCRIPTION_ID}
      isBusy={isBusy}
      onClose={onCancel}
    >
      <DialogTitle id={DELETE_TITLE_ID}>Delete “{role.title}”?</DialogTitle>
      <div id={DELETE_DESCRIPTION_ID} className={styles.dialogBody}>
        <p>
          {count > 0
            ? `This permanently deletes the role and ${candidatesText(count)}.`
            : "This permanently deletes the role."}
        </p>
        <div className={styles.deletedBox}>
          <span className={styles.overline}>Deleted permanently</span>
          <ul className={styles.deletedList}>
            {deletedItems.map((item) => (
              <li key={item} className={styles.deletedItem}>
                <span className={styles.smallIconBox}>
                  <Minus aria-hidden="true" size={12} className={styles.mutedIcon} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        {count === 0 && <p>No candidates have applied to this role.</p>}
        <p className={styles.smallMuted}>This can’t be undone.</p>
      </div>
      {hasFailed && <DialogFailure />}
      <DialogActions>
        <Button variant="secondary" onClick={onCancel} isDisabled={isBusy} isInitialFocus>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} isBusy={isBusy}>
          {isBusy ? "Deleting…" : count > 0 ? `Delete role and ${candidatesText(count)}` : "Delete role"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const REGENERATE_TITLE_ID = "regenerate-link-title";
const REGENERATE_DESCRIPTION_ID = "regenerate-link-description";

// "Regenerate the public link?" (S2-B8). The design asks for confirmation because the old link
// stops working at once.
export function RegenerateLinkDialog({ role, isBusy, hasFailed, onCancel, onConfirm }: ActionDialogProps) {
  const switchState = role.acceptingApplications
    ? "Applications stay turned on. Regenerating doesn’t change this setting."
    : "Applications stay turned off. Regenerating doesn’t change this setting.";

  return (
    <Dialog
      role="dialog"
      titleId={REGENERATE_TITLE_ID}
      descriptionId={REGENERATE_DESCRIPTION_ID}
      isBusy={isBusy}
      onClose={onCancel}
    >
      <DialogTitle id={REGENERATE_TITLE_ID}>Regenerate the public link?</DialogTitle>
      <div id={REGENERATE_DESCRIPTION_ID} className={styles.dialogBody}>
        <p className={styles.mutedText}>A new link replaces the current one.</p>
        <ul className={styles.regenerateList}>
          <li className={styles.regenerateItem}>
            <span className={styles.iconBox}>
              <Link2Off aria-hidden="true" size={16} className={styles.brassIcon} />
            </span>
            The current link stops working immediately. Anyone who opens it sees the closed page.
          </li>
          <li className={styles.regenerateItem}>
            <span className={styles.iconBox}>
              <FileCheck aria-hidden="true" size={16} className={styles.accentIcon} />
            </span>
            Applications already submitted are not affected.
          </li>
          <li className={styles.regenerateItem}>
            <span className={styles.iconBox}>
              <ToggleRight aria-hidden="true" size={16} className={styles.mutedIcon} />
            </span>
            {switchState}
          </li>
        </ul>
      </div>
      {hasFailed && <DialogFailure />}
      <DialogActions>
        <Button variant="secondary" onClick={onCancel} isDisabled={isBusy} isInitialFocus>
          Cancel
        </Button>
        <Button variant="primary" onClick={onConfirm} isBusy={isBusy}>
          {isBusy ? "Regenerating…" : "Regenerate link"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function DialogFailure() {
  return (
    <p role="alert" className={styles.dialogFailure}>
      <span className={styles.smallIconBox}>
        <CircleAlert aria-hidden="true" size={16} />
      </span>
      {UNEXPECTED_ERROR_MESSAGE}
    </p>
  );
}
