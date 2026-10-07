import type { RoleSummary } from "../types";
import { RoleRow } from "./RoleRow";
import styles from "./RolesList.module.css";

// Column titles for sighted users; each row link already carries its full accessible name.
export function RolesColumnHeader() {
  return (
    <div aria-hidden="true" className={styles.columnHeader}>
      <span>Role · newest first</span>
      <span>Status</span>
      <span>Applications</span>
    </div>
  );
}

// The roles in the order received, which is newest first (S2-B1).
export function RolesList({ roles }: { roles: RoleSummary[] }) {
  return (
    <>
      <RolesColumnHeader />
      <ul aria-label="Roles" className={styles.list}>
        {roles.map((role, index) => (
          <RoleRow key={role.id} role={role} index={index} />
        ))}
      </ul>
    </>
  );
}
