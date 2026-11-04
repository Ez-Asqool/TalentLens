import { Info } from "lucide-react";
import { ROLES_LIMIT_TEXT } from "@/components/ShellSidebar";
import { MAX_ROLES_PER_USER } from "@/lib/constants";
import styles from "./RolesUsage.module.css";

// Describes the unavailable Create role at the limit (CreateRoleAction).
export const ROLES_USAGE_NOTE_ID = "roles-usage-note";

// The "N of MAX_ROLES_PER_USER roles" meter (S2-B3), with the limit text at the maximum (S2-B21).
// One tick per allowed role; the text carries the meaning, the ticks are decoration.
export function RolesUsage({ roleCount }: { roleCount: number }) {
  const isAtMaximum = roleCount >= MAX_ROLES_PER_USER;
  const ticks = Array.from({ length: MAX_ROLES_PER_USER }, (_, tickIndex) => tickIndex < roleCount);

  return (
    <div className={styles.usage}>
      <span aria-hidden="true" className={styles.ticks}>
        {ticks.map((isUsed, tickIndex) => (
          <span key={tickIndex} className={styles.tick} data-used={isUsed || undefined} />
        ))}
      </span>
      <span id={ROLES_USAGE_NOTE_ID} className={styles.label}>
        {roleCount} of {MAX_ROLES_PER_USER} roles
        {isAtMaximum && (
          <>
            <span> · </span>
            <Info aria-hidden="true" size={16} className={styles.infoIcon} />
            <span>{ROLES_LIMIT_TEXT}</span>
          </>
        )}
      </span>
    </div>
  );
}
