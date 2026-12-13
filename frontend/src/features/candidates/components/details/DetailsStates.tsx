import { RefreshCw, TriangleAlert } from "lucide-react";
import { LoadingTitle } from "@/components/PageHeader";
import { useHideShellPlace } from "@/components/ShellContext";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import styles from "./CandidateDetails.module.css";

// The states before the candidate arrives (design frames A1 to A3). There is no header and no tab
// row yet, so each has exactly one h1 of its own (UI-B10): the hidden busy h1, or the page-level
// block's title (D-87). "Candidate not found" is the shared CandidateNotFound.

// "Load error" (design frame A2): not the Not found page. The error page marks nothing in the
// sidebar (UI-B5).
export function CandidateLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      level="page"
      icon={TriangleAlert}
      tone="error"
      title="Candidate couldn’t be loaded"
      description="The connection was interrupted before the candidate arrived. Nothing has been lost."
      isAlert
      action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
    />
  );
}

// "Loading" (design frame A1): the hidden busy h1 beside the skeleton of the tile and name, the
// tab row, and a card with the ring and lines.
export function DetailsSkeleton() {
  return (
    <div className={styles.loaded}>
      <LoadingTitle>Loading candidate</LoadingTitle>
      <div aria-hidden="true" className={styles.skeletonHead}>
        <span className={styles.skeletonTile} />
        <span className={styles.skeletonLines}>
          <Skeleton width="min(calc(var(--tl-space-12) * 2 + var(--tl-space-3) + var(--tl-space-0_5)), 100%)" height="var(--tl-space-3_5)" />
          <Skeleton width="min(calc(var(--tl-space-12) * 3 + var(--tl-space-1_5)), 100%)" height="var(--tl-space-1_75)" />
        </span>
      </div>
      <span aria-hidden="true" className={styles.skeletonTabs} />
      <div aria-hidden="true" className={styles.skeletonCard}>
        <span className={styles.skeletonRing} />
        <span className={styles.skeletonCardLines}>
          <Skeleton width="30%" height="var(--tl-label-h-sm)" />
          <Skeleton width="70%" height="var(--tl-space-1_5)" />
          <Skeleton width="96%" height="var(--tl-space-1_5)" />
          <Skeleton width="90%" height="var(--tl-space-1_5)" />
          <Skeleton width="60%" height="var(--tl-space-1_5)" />
          <Skeleton width="48%" height="var(--tl-space-8)" />
        </span>
      </div>
    </div>
  );
}
