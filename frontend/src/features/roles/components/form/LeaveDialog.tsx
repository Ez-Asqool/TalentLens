import { Button } from "@/components/Button";
import { Dialog, DialogActions, DialogTitle } from "@/components/Dialog";
import styles from "./RoleForm.module.css";

const TITLE_ID = "leave-dialog-title";
const DESCRIPTION_ID = "leave-dialog-description";

type LeaveDialogProps = {
  onStay: () => void;
  onLeave: () => void;
};

// "Leave without saving?" (S2-E21). Stay is the safe, primary action and gets focus first; Leave
// is secondary and not red, because it discards a draft, not stored data (design assumptions).
export function LeaveDialog({ onStay, onLeave }: LeaveDialogProps) {
  return (
    <Dialog role="dialog" titleId={TITLE_ID} descriptionId={DESCRIPTION_ID} onClose={onStay}>
      <DialogTitle id={TITLE_ID}>Leave without saving?</DialogTitle>
      <p id={DESCRIPTION_ID} className={styles.dialogText}>
        You have unsaved changes on this page. If you leave now, they will be lost.
      </p>
      <DialogActions>
        <Button variant="secondary" onClick={onLeave}>
          Leave
        </Button>
        <Button variant="primary" onClick={onStay} isInitialFocus>
          Stay
        </Button>
      </DialogActions>
    </Dialog>
  );
}
