import Link from "next/link";
import { ArrowRight, CircleAlert, RefreshCw } from "lucide-react";
import { candidatesText } from "@/lib/countText";
import type { RoleContext } from "../../types";
import styles from "./CandidateList.module.css";

type ListHeaderProps = {
  role: RoleContext;
  // The role's total, the Spec 2 counter (S4-B3); null while the filters in the address are invalid.
  totalCount: number | null;
  showRefresh: boolean;
  // The list refreshes by itself: it is loaded and the tab is visible (S4-B6, S4-B29).
  isAutoUpdating: boolean;
  isRefreshing: boolean;
  hasRefreshFailed: boolean;
  onRefresh: () => void;
};

// Eyebrow, role title, the count with Refresh, and the "could not refresh" notice (S4-E13). The
// "Updating automatically" note is plain text, never announced (S4-B29).
export function ListHeader({
  role,
  totalCount,
  showRefresh,
  isAutoUpdating,
  isRefreshing,
  hasRefreshFailed,
  onRefresh,
}: ListHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.topLine}>
        <span className={styles.overline}>Candidates</span>
        <Link href={`/roles/${role.id}`} className={styles.backLink}>
          Back to role
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
      <h1 className={styles.title}>{role.title}</h1>
      <div className={styles.countRow}>
        {totalCount !== null && <span className={styles.count}>{candidatesText(totalCount)}</span>}
        {showRefresh && (
          <div className={styles.refreshGroup}>
            {isAutoUpdating && (
              <span className={styles.autoNote}>
                <span aria-hidden="true" className={styles.pulseDot} />
                Updating automatically
              </span>
            )}
            <button type="button" onClick={onRefresh} disabled={isRefreshing} className={`tl-press ${styles.refreshButton}`}>
              <RefreshCw aria-hidden="true" size={16} className={isRefreshing ? "tl-spin" : undefined} />
              {isRefreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        )}
      </div>
      {hasRefreshFailed && !isRefreshing && (
        <div role="alert" className={styles.refreshFailed}>
          <CircleAlert aria-hidden="true" size={16} />
          <span>Could not refresh. The list may be out of date.</span>
          <button type="button" onClick={onRefresh} className={styles.inlineRetry}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
