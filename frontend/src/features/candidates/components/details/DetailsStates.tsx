import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import styles from "./CandidateDetails.module.css";
import { useHideShellPlace } from "@/components/ShellContext";

// "Load error" (design frame C8): not the Not found page. The block is the page's only content,
// so its title is the h1.
export function CandidateLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="Candidate couldn’t be loaded"
      description="The connection was interrupted before the candidate arrived. Nothing has been lost."
      isAlert
      isPageHeading
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </StateBlock>
  );
}

// "Loading": the page's shape, the evaluation panel and the viewer included (design frame C2);
// announced once for screen readers.
export function DetailsSkeleton() {
  return (
    <div className={styles.loaded}>
      <p role="status" className="visually-hidden">
        Loading candidate
      </p>
      <div aria-hidden="true" className={styles.skeletonHead}>
        <Skeleton width="180px" height="11px" />
        <Skeleton width="min(260px, 100%)" height="40px" />
        <Skeleton width="220px" height="14px" />
      </div>
      <div aria-hidden="true" className={styles.grid}>
        <div className={`${styles.skeletonEvaluation} ${styles.evaluationArea}`}>
          <Skeleton width="22%" height="20px" />
          <Skeleton width="14%" height="40px" />
          <Skeleton width="100%" height="8px" />
          <Skeleton width="94%" height="12px" />
          <Skeleton width="70%" height="12px" />
        </div>
        <div className={`${styles.viewerCard} ${styles.mainColumn}`}>
          <div className={styles.skeletonTabs}>
            <Skeleton width="40px" height="12px" />
            <Skeleton width="96px" height="12px" />
          </div>
          <div className={styles.skeletonViewer}>
            <Skeleton width="100%" height="100%" />
          </div>
        </div>
        <div className={`${styles.infoCard} ${styles.sideColumn}`}>
          <Skeleton width="40%" height="22px" />
          <Skeleton width="30%" height="10px" />
          <Skeleton width="70%" height="16px" />
          <Skeleton width="30%" height="10px" />
          <Skeleton width="85%" height="16px" />
          <Skeleton width="100%" height="88px" />
        </div>
      </div>
    </div>
  );
}
