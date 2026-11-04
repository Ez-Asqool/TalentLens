import { ArrowDown } from "lucide-react";
import type { ReactNode } from "react";
import type { RoleSummary } from "../types";
import { RoleRow } from "./RoleRow";
import styles from "./RolesList.module.css";

const ROLES_HEADING_ID = "roles-heading";

// The "Roles" card that holds the rows, or the skeleton rows while they load. From 600px it is
// one white card with column titles; below, the rows are cards of their own.
export function RolesSection({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby={ROLES_HEADING_ID} className={styles.section}>
      <h2 id={ROLES_HEADING_ID} className={styles.heading}>
        Roles
      </h2>
      {/* For sighted users; each row's title link already carries its full accessible name. */}
      <div aria-hidden="true" className={styles.columnHeader}>
        <span>Role</span>
        <span className={styles.sorted}>
          Created
          <ArrowDown size={12} />
        </span>
        <span>Status</span>
        <span>Applications</span>
        <span />
      </div>
      {children}
    </section>
  );
}

// The roles in the order received, which is newest first (S2-B1).
export function RolesList({ roles, onCopyLink }: { roles: RoleSummary[]; onCopyLink: (role: RoleSummary) => void }) {
  return (
    <RolesSection>
      <ul className={styles.list}>
        {roles.map((role, index) => (
          <RoleRow key={role.id} role={role} index={index} onCopyLink={onCopyLink} />
        ))}
      </ul>
    </RolesSection>
  );
}
