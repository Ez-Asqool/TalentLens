import { Skeleton } from "@/components/Skeleton";
import { RolesColumnHeader } from "./RolesList";
import styles from "./RolesList.module.css";

// Varied title widths so the placeholder reads as a list, as in the design.
const TITLE_WIDTHS = ["46%", "34%", "40%", "28%"];

// "Dashboard loading" in the Spec 2 UI states: skeleton rows.
export function RolesListSkeleton() {
  return (
    <>
      <p role="status" className="visually-hidden">
        Loading roles…
      </p>
      <RolesColumnHeader />
      <div aria-hidden="true" className={styles.list}>
        {TITLE_WIDTHS.map((titleWidth) => (
          <div key={titleWidth} className={styles.skeletonRow}>
            <span className={styles.skeletonStack}>
              <Skeleton width={titleWidth} height="14px" />
              <Skeleton width="110px" height="10px" />
            </span>
            <Skeleton width="96px" height="24px" />
            <span className={styles.skeletonStack}>
              <Skeleton width="60px" height="12px" />
              <Skeleton width="100%" height="4px" />
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
