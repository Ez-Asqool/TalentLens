import { MAX_ROLES_PER_USER } from "@/lib/constants";
import styles from "./RolesUsage.module.css";

// The "N of MAX_ROLES_PER_USER roles" meter (S2-B3). One tick per allowed role; the text carries
// the meaning, the ticks are decoration.
export function RolesUsage({ roleCount }: { roleCount: number }) {
  const isAtMaximum = roleCount >= MAX_ROLES_PER_USER;
  const usedTickClass = isAtMaximum ? styles.tickFull : styles.tickUsed;
  const ticks = Array.from({ length: MAX_ROLES_PER_USER }, (_, tickIndex) => tickIndex < roleCount);

  return (
    <div className={styles.usage}>
      <span aria-hidden="true" className={styles.ticks}>
        {ticks.map((isUsed, tickIndex) => (
          <span key={tickIndex} className={`${styles.tick} ${isUsed ? usedTickClass : ""}`} />
        ))}
      </span>
      <span className={styles.label}>
        {roleCount} of {MAX_ROLES_PER_USER} roles
      </span>
    </div>
  );
}
