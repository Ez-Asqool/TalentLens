import { ArrowLeft, RefreshCw, SearchX, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import { LoadingTitle } from "@/components/PageHeader";
import { useHideShellPlace } from "@/components/ShellContext";
import { Skeleton } from "@/components/Skeleton";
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

type StateBlockProps = {
  icon: LucideIcon;
  tileClass: string;
  title: string;
  description: string;
  isAlert?: boolean;
  children: ReactNode;
};

// The design's page state: a card with the icon tile, the h1, the text, and one action.
function RoleStateBlock({ icon: Icon, tileClass, title, description, isAlert = false, children }: StateBlockProps) {
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.stateBlock}`}>
      <span className={`${styles.stateTile} ${tileClass}`}>
        <Icon aria-hidden="true" size={22} />
      </span>
      <h1 className={styles.stateTitle}>{title}</h1>
      <p className={styles.stateDescription}>{description}</p>
      <div className={styles.stateAction}>{children}</div>
    </section>
  );
}

// The error and not-found pages mark nothing in the sidebar (UI-B5).
export function RolePageError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <RoleStateBlock
      icon={TriangleAlert}
      tileClass={styles.stateError}
      title="This role couldn’t be loaded"
      description="The connection was interrupted before the role arrived. Nothing has been lost."
      isAlert
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} isSmall>
        Try again
      </Button>
    </RoleStateBlock>
  );
}

// "Role not found": the same page for a missing role and someone else's (S1-B6, S2-B11).
export function RolePageNotFound() {
  useHideShellPlace();
  return (
    <RoleStateBlock
      icon={SearchX}
      tileClass={styles.tileAccent}
      title="Role not found"
      description="This role doesn’t exist, or you don’t have access to it."
    >
      <Button variant="secondary" icon={ArrowLeft} href="/roles" isSmall>
        Back to roles
      </Button>
    </RoleStateBlock>
  );
}
