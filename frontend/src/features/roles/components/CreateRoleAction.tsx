import { Info, Plus } from "lucide-react";
import { Button } from "@/components/Button";
import { MAX_ROLES_PER_USER } from "@/lib/constants";
import styles from "./CreateRoleAction.module.css";

const MAXIMUM_HELP_ID = "create-role-maximum-help";

// "Create role", or at MAX_ROLES_PER_USER a disabled button with a short explanation instead of
// an error (S2-B3, Spec 2 UI states). Deleting a role frees a slot; disabling one does not (S2-E14).
export function CreateRoleAction({ roleCount }: { roleCount: number }) {
  if (roleCount < MAX_ROLES_PER_USER) {
    return (
      <div className={styles.action}>
        <Button variant="primary" icon={Plus} href="/roles/new">
          Create role
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.action}>
      <Button variant="primary" icon={Plus} unavailableReasonId={MAXIMUM_HELP_ID}>
        Create role
      </Button>
      <p id={MAXIMUM_HELP_ID} className={styles.help}>
        <Info aria-hidden="true" size={14} className={styles.helpIcon} />
        You’re using all {MAX_ROLES_PER_USER} roles. Delete a role to make room for a new one.
      </p>
    </div>
  );
}
