import { CircleAlert, RefreshCw } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { FILTER_PANEL_ID } from "@/components/FilterPanel";
import { FiltersButton } from "@/components/FiltersButton";
import { PageHeader } from "@/components/PageHeader";
import { candidatesText } from "@/lib/countText";
import styles from "./CandidateList.module.css";

// The page's header block: the Page Header with "Candidates" as the one h1 and the role title as
// the context line above it (UI-B10, D-73), then the count row when the list has loaded. The role
// title is left out when it is not known (the error state).
export function ListHeader({ roleTitle, children }: { roleTitle?: string; children?: ReactNode }) {
  return (
    <div className={styles.header}>
      <PageHeader title="Candidates" context={roleTitle} />
      {children}
    </div>
  );
}

export type FilterControls = {
  isOpen: boolean;
  activeCount: number;
  onToggle: () => void;
  onClear: () => void;
};

type CountRowProps = {
  // The role's total, the Spec 2 counter (S4-B3); null while the filters in the address are invalid.
  totalCount: number | null;
  // The Filters button and Refresh: shown for a role with candidates (S4-B29, S4-B32).
  filters: FilterControls | null;
  // The page moves focus to the Filters button after the inline Clear filters.
  filtersButtonRef: Ref<HTMLButtonElement>;
  // The list refreshes by itself: it is loaded and the tab is visible (S4-B6, S4-B29).
  isAutoUpdating: boolean;
  isRefreshing: boolean;
  // A new address (filters, sort, page) is loading: Refresh waits for it (CR-3).
  isUpdating: boolean;
  hasRefreshFailed: boolean;
  onRefresh: () => void;
  // On a phone the "Updating automatically" note gets its own line under the row (design).
  isMobile: boolean;
};

// The count, the Filters button with "Clear filters" while the container is closed (S4-B32),
// Refresh with the "Updating automatically" note, and the "could not refresh" notice (S4-E13).
// The note is plain text, never announced (S4-B29).
export function CountRow({
  totalCount,
  filters,
  filtersButtonRef,
  isAutoUpdating,
  isRefreshing,
  isUpdating,
  hasRefreshFailed,
  onRefresh,
  isMobile,
}: CountRowProps) {
  const showsAutoNote = filters !== null && isAutoUpdating;
  // Invalid filters in the address: no list, so no count and no Refresh (S4-B6, S4-B17, design
  // frame L12), and no empty row holding their place under the title.
  const hasRow = totalCount !== null || filters !== null;
  return (
    <>
      {hasRow && (
        <div className={styles.countRow}>
          {totalCount !== null && <span className={styles.count}>{candidatesText(totalCount)}</span>}
          {filters && (
            <div className={styles.controls}>
              <div className={styles.filterGroup}>
                <FiltersButton
                  ref={filtersButtonRef}
                  isOpen={filters.isOpen}
                  activeCount={filters.activeCount}
                  controlsId={FILTER_PANEL_ID}
                  onToggle={filters.onToggle}
                />
                {!filters.isOpen && filters.activeCount > 0 && (
                  <button type="button" onClick={filters.onClear} className={styles.inlineClear}>
                    Clear filters
                  </button>
                )}
              </div>
              <Divider />
              {showsAutoNote && !isMobile && (
                <>
                  <AutoNote />
                  <Divider />
                </>
              )}
              <button type="button" onClick={onRefresh} disabled={isRefreshing || isUpdating} className={`tl-press ${styles.refreshButton}`}>
                <RefreshCw aria-hidden="true" size={16} className={isRefreshing ? "tl-spin" : undefined} />
                {isRefreshing ? "Refreshing…" : "Refresh"}
              </button>
            </div>
          )}
        </div>
      )}
      {showsAutoNote && isMobile && <AutoNote />}
      {hasRefreshFailed && !isRefreshing && (
        <div role="alert" className={styles.refreshFailed}>
          <CircleAlert aria-hidden="true" size={16} />
          <span>Could not refresh. The list may be out of date.</span>
          <button type="button" onClick={onRefresh} className={styles.inlineRetry}>
            Try again
          </button>
        </div>
      )}
    </>
  );
}

function AutoNote() {
  return (
    <span className={styles.autoNote}>
      <span aria-hidden="true" className={styles.pulseDot} />
      Updating automatically
    </span>
  );
}

function Divider() {
  return <span aria-hidden="true" className={styles.divider} />;
}
