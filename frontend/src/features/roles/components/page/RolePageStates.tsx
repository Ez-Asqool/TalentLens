import { RefreshCw, TriangleAlert } from "lucide-react";
import { LoadingTitle } from "@/components/PageHeader";
import { useHideShellPlace } from "@/components/ShellContext";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import styles from "./RolePageView.module.css";

// The role page's loading, error, and Not found states (Role Page.dc.html). Each renders exactly
// one h1 (UI-B10). Edit role keeps its own versions in RoleStates.tsx.

// "Loading role": the hidden busy h1 and skeleton cards in the page's layout.
export function RolePageLoading() {
  return (
    <>
      <LoadingTitle>Loading role</LoadingTitle>
      <div aria-hidden="true" className={styles.skeletonHead}>
        <Skeleton width="120px" height="var(--tl-space-1_5)" />
        <Skeleton width="min(420px, 100%)" height="var(--tl-space-4)" />
        <Skeleton width="180px" height="var(--tl-space-1_75)" />
      </div>
      <div aria-hidden="true" className={styles.grid}>
        <SkeletonCard className={styles.areaDescription} lines={["100%", "94%", "86%", "90%", "64%"]} />
        <SkeletonCard className={styles.areaLink} lines={["100%", "86%", "64%"]} />
      </div>
    </>
  );
}

function SkeletonCard({ className, lines }: { className: string; lines: string[] }) {
  return (
    <div className={`${styles.card} ${styles.skeletonCard} ${className}`}>
      <Skeleton width="40%" height="var(--tl-space-2_25)" />
      {lines.map((width, index) => (
        <Skeleton key={index} width={width} height="var(--tl-space-1_5)" />
      ))}
    </div>
  );
}

// The load error replaces the page: a page-level block, its title the page's h1 (D-87). The error
// page marks nothing in the sidebar (UI-B5). "Role not found" is the shared RoleNotFound.
export function RolePageError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      level="page"
      icon={TriangleAlert}
      tone="error"
      title="This role couldn’t be loaded"
      description="The connection was interrupted before the role arrived. Nothing has been lost."
      isAlert
      action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
    />
  );
}
