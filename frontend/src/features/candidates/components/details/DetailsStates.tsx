import { ArrowLeft, RefreshCw, SearchX, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import { LoadingTitle } from "@/components/PageHeader";
import { useHideShellPlace } from "@/components/ShellContext";
import { Skeleton } from "@/components/Skeleton";
import styles from "./CandidateDetails.module.css";

// The states before the candidate arrives (design frames A1 to A3). There is no header and no tab
// row yet, so each has exactly one h1 of its own (UI-B10): the hidden busy h1, or the card's title.

type DetailsStateCardProps = {
  icon: LucideIcon;
  tone: "error" | "muted";
  title: string;
  description: string;
  isAlert?: boolean;
  children: ReactNode;
};

// The design's state card: a white card with the icon tile, the title as the page's h1, the text,
// and one action. A local copy, as in steps 7 and 8; the shared StateBlock and NotFoundStates are
// unchanged.
function DetailsStateCard({ icon: Icon, tone, title, description, isAlert = false, children }: DetailsStateCardProps) {
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.stateCard}`}>
      <span className={`${styles.stateTile} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={22} />
      </span>
      <h1 className={styles.statePageTitle}>{title}</h1>
      <p className={styles.stateDescription}>{description}</p>
      <div className={styles.stateAction}>{children}</div>
    </section>
  );
}

// "Load error" (design frame A2): not the Not found page. The error page marks nothing in the
// sidebar (UI-B5).
export function CandidateLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <DetailsStateCard
      icon={TriangleAlert}
      tone="error"
      title="Candidate couldn’t be loaded"
      description="The connection was interrupted before the candidate arrived. Nothing has been lost."
      isAlert
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </DetailsStateCard>
  );
}

// "Candidate not found" (S1-B6, S4-AC8, S4-E2, S4-E23, design frame A3). Also for a candidate
// deleted in another tab. The button keeps the list's filters (UI-B6 allows it).
export function DetailsNotFound({ listHref }: { listHref: string }) {
  useHideShellPlace();
  return (
    <DetailsStateCard
      icon={SearchX}
      tone="muted"
      title="Candidate not found"
      description="This candidate doesn’t exist, or you don’t have access to it."
    >
      <Button variant="primary" icon={ArrowLeft} href={listHref} hasTabletTouchTarget>
        Back to candidates
      </Button>
    </DetailsStateCard>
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
