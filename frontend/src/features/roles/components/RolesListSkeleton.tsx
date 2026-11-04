import type { CSSProperties } from "react";
import { RolesSection } from "./RolesList";
import styles from "./RolesListSkeleton.module.css";

// Varied title widths so the placeholder reads as a list, as in the design.
const TITLE_WIDTHS = ["46%", "34%", "40%", "28%"];

// "Dashboard loading" in the Spec 2 UI states: the Roles card with skeleton rows. The page's busy
// h1 and the status line below say it is loading; the shapes are hidden from screen readers.
export function RolesListSkeleton() {
  return (
    <RolesSection>
      <p role="status" className="visually-hidden">
        Loading roles…
      </p>
      <div aria-hidden="true" className={styles.list}>
        {TITLE_WIDTHS.map((titleWidth) => (
          <div key={titleWidth} className={styles.row} style={{ "--title-width": titleWidth } as CSSProperties}>
            <span className={styles.identity}>
              <span className={`tl-skeleton ${styles.tile}`} />
              <span className={styles.titleStack}>
                <span className={`tl-skeleton ${styles.title}`} />
                <span className={`${styles.plain} ${styles.cardLine}`} />
              </span>
            </span>
            <span className={`${styles.plain} ${styles.date}`} />
            <span className={`tl-skeleton ${styles.pill}`} />
            <span className={styles.counter}>
              <span className={`${styles.plain} ${styles.count}`} />
              <span className={`${styles.plain} ${styles.bar}`} />
            </span>
            <span className={styles.actions} />
          </div>
        ))}
      </div>
    </RolesSection>
  );
}
