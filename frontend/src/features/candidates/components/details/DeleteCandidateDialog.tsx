import { CircleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Dialog, DialogActions, DialogTitle } from "@/components/Dialog";
import type { CandidateDetail } from "../../types";
import styles from "./CandidateDetails.module.css";

type DeleteCandidateDialogProps = {
  candidate: CandidateDetail;
  isBusy: boolean;
  hasFailed: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

const TITLE_ID = "delete-candidate-title";
const DESCRIPTION_ID = "delete-candidate-description";

// The confirmation of S4-B8: who is deleted and that the CV file and every evaluation go with
// them, permanently. Cancel gets focus first; focus is trapped and Escape closes (NFR-22).
export function DeleteCandidateDialog({ candidate, isBusy, hasFailed, onCancel, onConfirm }: DeleteCandidateDialogProps) {
  return (
    <Dialog role="alertdialog" titleId={TITLE_ID} descriptionId={DESCRIPTION_ID} isBusy={isBusy} onClose={onCancel}>
      <DialogTitle id={TITLE_ID}>Delete this candidate?</DialogTitle>
      <div id={DESCRIPTION_ID} className={styles.dialogBody}>
        <div className={styles.dialogWho}>
          <span className={styles.dialogName}>{candidate.name}</span>
          <span className={styles.dialogMeta}>
            {candidate.email} · {candidate.roleTitle}
          </span>
        </div>
        <p>
          This permanently removes the candidate’s CV file and all evaluations of this candidate. This can’t be undone.
        </p>
      </div>
      {hasFailed && (
        <p role="alert" className={styles.inlineAlert}>
          <span className={styles.alertIconBox}>
            <CircleAlert aria-hidden="true" size={16} />
          </span>
          The candidate couldn’t be deleted because the connection failed. Nothing was removed. Try again.
        </p>
      )}
      <DialogActions>
        <Button variant="secondary" onClick={onCancel} isDisabled={isBusy} isInitialFocus hasTabletTouchTarget>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} isBusy={isBusy} hasTabletTouchTarget>
          {isBusy ? "Deleting…" : "Delete candidate"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
