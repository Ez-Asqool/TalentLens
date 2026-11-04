import { Plus } from "lucide-react";
import { Button } from "@/components/Button";
import { ROLES_LIMIT_TEXT } from "@/components/ShellSidebar";
import { MAX_ROLES_PER_USER } from "@/lib/constants";
import { ROLES_USAGE_NOTE_ID } from "./RolesUsage";
import styles from "./CreateRoleAction.module.css";

// The header's "Create role". At MAX_ROLES_PER_USER it stays focusable but unavailable, described
// by the usage line's limit text and with the same text as its tooltip, instead of an error
// (S2-B3, S2-B21). Deleting a role frees a slot; pausing one does not (S2-E14).
export function CreateRoleAction({ roleCount }: { roleCount: number }) {
  const isAtMaximum = roleCount >= MAX_ROLES_PER_USER;

  return (
    <div className={styles.action}>
      {isAtMaximum ? (
        <Button variant="primary" icon={Plus} unavailableReasonId={ROLES_USAGE_NOTE_ID} title={ROLES_LIMIT_TEXT}>
          Create role
        </Button>
      ) : (
        <Button variant="primary" icon={Plus} href="/roles/new">
          Create role
        </Button>
      )}
    </div>
  );
}
