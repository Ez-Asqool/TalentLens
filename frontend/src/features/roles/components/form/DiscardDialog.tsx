import { Button } from "@/components/Button";
import { Dialog, DialogActions, DialogTitle } from "@/components/Dialog";
import styles from "./RoleForm.module.css";

const TITLE_ID = "discard-dialog-title";
const DESCRIPTION_ID = "discard-dialog-description";

type DiscardDialogProps = {
  isCreate: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
};

// Leaving the role form with unsaved changes, by Cancel or by any link of the shell (S2-E21,
// docs/design/Create Role.dc.html). Keep editing is the safe choice and gets focus first.
export function DiscardDialog({ isCreate, onKeepEditing, onDiscard }: DiscardDialogProps) {
  return (
    <Dialog role="dialog" titleId={TITLE_ID} descriptionId={DESCRIPTION_ID} onClose={onKeepEditing}>
      <DialogTitle id={TITLE_ID}>{isCreate ? "Discard this role?" : "Discard your changes?"}</DialogTitle>
      <p id={DESCRIPTION_ID} className={styles.dialogText}>
        Your changes will be lost.
      </p>
      <DialogActions>
        <Button variant="secondary" onClick={onKeepEditing} isInitialFocus>
          Keep editing
        </Button>
        <Button variant="danger" onClick={onDiscard}>
          Discard
        </Button>
      </DialogActions>
    </Dialog>
  );
}
