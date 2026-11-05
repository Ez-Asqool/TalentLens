import { LoadingTitle } from "@/components/PageHeader";
import { Skeleton } from "@/components/Skeleton";
import { COPY } from "../messages";
import styles from "./ApplicationPage.module.css";

// Loading (design A01): the hidden busy h1 (UI-B10), then the title and description on the left
// and the form card on the right; one column on tablet and mobile. Sizes are the design's
// skeleton sizes.
export function ApplicationSkeleton() {
  return (
    <>
      <LoadingTitle>{COPY.loadingTitle}</LoadingTitle>
      <div role="status" aria-busy="true" className={styles.layout}>
        <span className="visually-hidden">{COPY.loading}</span>
        <div className={styles.skeletonText}>
          <div className={styles.skeletonGroup}>
            <Skeleton width="70%" height="40px" />
          </div>
          <div className={styles.skeletonGroup}>
            <Skeleton width="100%" height="14px" />
            <Skeleton width="96%" height="14px" />
            <Skeleton width="92%" height="14px" />
            <Skeleton width="60%" height="14px" />
          </div>
          <div className={styles.skeletonGroup}>
            <Skeleton width="100%" height="14px" />
            <Skeleton width="88%" height="14px" />
            <Skeleton width="72%" height="14px" />
          </div>
        </div>
        <div className={styles.skeletonCard}>
          <Skeleton width="55%" height="24px" />
          <Skeleton width="30%" height="12px" />
          <Skeleton width="100%" height="40px" />
          <Skeleton width="20%" height="12px" />
          <Skeleton width="100%" height="40px" />
          <Skeleton width="12%" height="12px" />
          <Skeleton width="100%" height="120px" />
          <Skeleton width="100%" height="72px" />
          <Skeleton width="100%" height="40px" />
        </div>
      </div>
    </>
  );
}
