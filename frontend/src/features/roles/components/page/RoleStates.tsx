import { ArrowLeft, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import styles from "./RolePage.module.css";
import { useHideShellPlace } from "@/components/ShellContext";

// "Role not found": the same page for a missing role and someone else's (S1-B6, S2-B11).
export function RoleNotFound() {
  useHideShellPlace();
  return (
    <StateBlock
      icon={SearchX}
      tone="muted"
      title="Role not found"
      description="This role doesn’t exist, or you don’t have access to it."
      showRule
      isPageHeading
      isPlain
    >
      <Button variant="primary" icon={ArrowLeft} href="/roles">
        Back to roles
      </Button>
    </StateBlock>
  );
}

export function RoleLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="This role couldn’t be loaded"
      description="The connection was interrupted before the role arrived. Nothing has been lost."
      isAlert
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
        Try again
      </Button>
    </StateBlock>
  );
}

// "Loading role": skeleton lines in the shape of the page; announced once for screen readers.
export function RolePageSkeleton() {
  return (
    <div className={styles.skeleton}>
      <p role="status" className="visually-hidden">
        Loading role
      </p>
      <div aria-hidden="true" className={styles.skeletonHead}>
        <Skeleton width="72px" height="12px" />
        <Skeleton width="min(360px, 100%)" height="40px" />
        <Skeleton width="220px" height="12px" />
      </div>
      <div aria-hidden="true" className={styles.grid}>
        <div className={`${styles.card} ${styles.mainColumn}`}>
          <Skeleton width="30%" height="20px" />
          <Skeleton width="100%" height="12px" />
          <Skeleton width="94%" height="12px" />
          <Skeleton width="80%" height="12px" />
          <Skeleton width="60%" height="12px" />
        </div>
        <div className={`${styles.card} ${styles.sideColumn}`}>
          <Skeleton width="40%" height="20px" />
          <Skeleton width="100%" height="36px" />
          <Skeleton width="50%" height="12px" />
          <Skeleton width="100%" height="4px" />
        </div>
      </div>
    </div>
  );
}
