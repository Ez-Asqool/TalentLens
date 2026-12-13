"use client";

import { Funnel, Inbox, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from "react";
import { FILTER_APPLY_ID, FILTER_CLEAR_ID, FILTER_PANEL_ID, FilterPanel } from "@/components/FilterPanel";
import { FiltersButton } from "@/components/FiltersButton";
import { Pagination } from "@/components/Pagination";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import table from "@/components/CandidateTable.module.css";
import { candidatesText } from "@/lib/countText";
import {
  DEFAULT_FILTERS,
  FIRST_PAGE,
  activeFilterCount,
  listQueryToSearch,
  parseListQuery,
  type ListFilters,
  type ListQuery,
  type SortOrder,
} from "@/lib/listQuery";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { SORT_WORDS, evaluatedCountText, versionTitle } from "../../labels";
import type { VersionDetail, VersionSelection } from "../../types";
import { useVersionCandidates, type VersionCandidatesData } from "../../useVersionCandidates";
import { VersionCandidateRows } from "./VersionCandidateRows";
import styles from "./VersionDetails.module.css";

// What a finished action announces once its page has arrived (design copy).
type PendingAnnouncement = "apply" | "clear" | "page" | "retry" | null;

const SKELETON_ROWS = 5;

type VersionCandidatesProps = {
  roleId: string;
  version: VersionDetail;
  selection: VersionSelection;
  // The role or the version is gone (deleted meanwhile): the page shows Not found.
  onVersionMissing: () => void;
};

// "Candidates evaluated with this version" (S6-B5 to S6-B10). The address holds the filters, sort,
// and page (S6-B9), so reload and Back keep them; every change pushes a new address. A status in
// the address is removed from it (S6-B17). A failed list leaves the criteria above in place.
export function VersionCandidates({ roleId, version, selection, onVersionMissing }: VersionCandidatesProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const parsed = useMemo(
    () => parseListQuery(new URLSearchParams(searchParams.toString()), { hasStatusFilter: false }),
    [searchParams],
  );
  const search = listQueryToSearch(parsed.query);
  const [announcement, announce] = usePoliteAnnouncement();
  const pendingAnnouncementRef = useRef<PendingAnnouncement>(null);

  const addressFor = useCallback((nextSearch: string) => (nextSearch ? `${pathname}?${nextSearch}` : pathname), [pathname]);
  const replaceSearch = useCallback(
    (nextSearch: string) => router.replace(addressFor(nextSearch), { scroll: false }),
    [router, addressFor],
  );
  const list = useVersionCandidates(roleId, version.versionNumber, search, replaceSearch);

  // A status, an unknown fit or sort, or a bad page was dropped or replaced: show that in the
  // address too (S6-B17, S6-E10).
  useEffect(() => {
    if (parsed.needsRewrite) replaceSearch(search);
  }, [parsed.needsRewrite, replaceSearch, search]);

  useEffect(() => {
    if (list.view.kind === "notFound") onVersionMissing();
  }, [list.view.kind, onVersionMissing]);

  const loadedData = list.view.kind === "loaded" ? list.view.data : null;
  useEffect(() => {
    const pending = pendingAnnouncementRef.current;
    if (!pending || !loadedData || loadedData.search !== search) return;
    pendingAnnouncementRef.current = null;
    announce(announcementFor(pending, loadedData));
  }, [loadedData, search, announce]);

  function goTo(query: ListQuery, pending: Exclude<PendingAnnouncement, null>) {
    const nextSearch = listQueryToSearch(query);
    // The same address loads nothing new, so the effect above would not run: the list shown is
    // already the answer (CR-19). A pending text would otherwise wait for the next read.
    if (nextSearch === search && loadedData?.search === search) {
      announce(announcementFor(pending, loadedData));
      return;
    }
    pendingAnnouncementRef.current = pending;
    router.push(addressFor(nextSearch), { scroll: false });
  }

  function retry() {
    pendingAnnouncementRef.current = "retry";
    list.retry();
  }

  // Applying, clearing, and changing the sort return to page 1 (S6-B9).
  const apply = (filters: ListFilters, sort: SortOrder) => goTo({ filters, sort, page: FIRST_PAGE }, "apply");
  // Clear filters keeps the applied sort, as on the candidate list (S4-B22).
  const clear = () => goTo({ filters: DEFAULT_FILTERS, sort: parsed.query.sort, page: FIRST_PAGE }, "clear");
  const showPage = (page: number) => goTo({ ...parsed.query, page }, "page");

  return (
    <section aria-labelledby="version-candidates-heading" className={styles.candidates}>
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      <div className={styles.candidatesHead}>
        <h2 id="version-candidates-heading" className={styles.candidatesTitle}>
          Candidates evaluated with this version
        </h2>
        <span className={styles.candidatesCount}>{evaluatedCountText(version.evaluatedCandidateCount)}</span>
      </div>
      {list.view.kind === "loading" && <CandidatesSkeleton />}
      {list.view.kind === "error" && <CandidatesLoadError onRetry={retry} />}
      {loadedData && (
        <LoadedCandidates
          roleId={roleId}
          version={version}
          data={loadedData}
          query={parsed.query}
          isUpdating={list.isUpdating}
          selection={selection}
          onRefresh={list.refresh}
          onVersionMissing={onVersionMissing}
          onApply={apply}
          onClear={clear}
          onPage={showPage}
        />
      )}
    </section>
  );
}

type LoadedCandidatesProps = {
  roleId: string;
  version: VersionDetail;
  data: VersionCandidatesData;
  query: ListQuery;
  isUpdating: boolean;
  selection: VersionSelection;
  onRefresh: () => void;
  onVersionMissing: () => void;
  onApply: (filters: ListFilters, sort: SortOrder) => void;
  onClear: () => void;
  onPage: (page: number) => void;
};

function LoadedCandidates({
  roleId,
  version,
  data,
  query,
  isUpdating,
  selection,
  onRefresh,
  onVersionMissing,
  onApply,
  onClear,
  onPage,
}: LoadedCandidatesProps) {
  const layout = useScreenLayout();
  const { result } = data;
  const hasCandidates = result !== null && result.totalCount > 0;
  const hasRows = result !== null && result.candidates.length > 0;
  const activeCount = activeFilterCount(query.filters);
  // Only a change of the applied filters or sort remounts the panel (as on the candidate list).
  const panelKey = listQueryToSearch({ ...query, page: FIRST_PAGE });
  // While the filters in the address are invalid there is no list, so the version's count is used.
  const versionCandidateCount = result?.totalCount ?? version.evaluatedCandidateCount;
  // The selection bar is shown whenever the version has candidates (Spec 7 design), also when the
  // filters hide all of them; it is pinned to the bottom of the screen on mobile.
  const hasSelectionBar = versionCandidateCount > 0;
  const shownIds = new Set(result?.candidates.map((row) => row.candidateId) ?? []);

  // The filter container is closed when the page opens (S6-B21, S4-B32). Invalid filters in the
  // address (result null) keep it open, so their inline messages are visible (S4-B17); the design
  // shows no Filters button in that state.
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const isPanelShown = result === null || isPanelOpen;
  const filtersButtonRef = useRef<HTMLButtonElement>(null);

  // New applied values remount the panel (panelKey), which drops the focus: the effect below
  // gives it to the button with this id in the new panel (as on the candidate list).
  const focusAfterRemountRef = useRef<string | null>(null);
  function remountFocus(filters: ListFilters, sort: SortOrder, buttonId: string): string | null {
    return listQueryToSearch({ filters, sort, page: FIRST_PAGE }) !== panelKey ? buttonId : null;
  }

  // Apply keeps the container open with focus on Apply (product owner decision, as on the
  // candidate list).
  function applyKeepingOpen(filters: ListFilters, sort: SortOrder) {
    setIsPanelOpen(true);
    focusAfterRemountRef.current = remountFocus(filters, sort, FILTER_APPLY_ID);
    onApply(filters, sort);
  }

  // The container's Clear filters keeps focus on itself, as Apply does (NFR-22, Day 21).
  function clearFromPanel() {
    focusAfterRemountRef.current = remountFocus(DEFAULT_FILTERS, query.sort, FILTER_CLEAR_ID);
    onClear();
  }

  useEffect(() => {
    const buttonId = focusAfterRemountRef.current;
    if (buttonId === null) return;
    focusAfterRemountRef.current = null;
    document.getElementById(buttonId)?.focus();
  }, [panelKey]);

  // The inline "Clear filters" and the one of No candidates match disappear once the filters are
  // cleared, so focus moves to Filters.
  function clearToFiltersButton() {
    filtersButtonRef.current?.focus();
    onClear();
  }

  return (
    <>
      {hasCandidates && (
        <FilterRow
          isOpen={isPanelOpen}
          activeCount={activeCount}
          buttonRef={filtersButtonRef}
          onToggle={() => setIsPanelOpen((current) => !current)}
          onClear={clearToFiltersButton}
        />
      )}
      {(result === null || hasCandidates) && (
        <FilterPanel
          key={panelKey}
          applied={query}
          addressErrors={data.filterErrors}
          sortWords={SORT_WORDS}
          onApply={applyKeepingOpen}
          onClear={clearFromPanel}
          isOpen={isPanelShown}
        />
      )}
      {hasSelectionBar &&
        selection.render({
          version,
          shownIds,
          versionCandidateCount,
          refreshList: onRefresh,
          markVersionMissing: onVersionMissing,
        })}
      <div aria-busy={isUpdating} className={isUpdating ? styles.updating : undefined}>
        {result === null && (
          <p className={styles.fixFilters}>
            <Funnel aria-hidden="true" size={16} />
            Fix the filters to see candidates.
          </p>
        )}
        {/* Section-level blocks: the criteria above stay (D-87). */}
        {result !== null && result.totalCount === 0 && (
          <StateBlock
            level="section"
            icon={Inbox}
            tone="muted"
            title="No candidates were evaluated with this version yet"
            description="Candidates evaluated while this version is the current criteria are listed here."
          />
        )}
        {hasCandidates && !hasRows && (
          <StateBlock
            level="section"
            icon={SearchX}
            tone="muted"
            title="No candidates match"
            description={`None of the ${candidatesText(result.totalCount)} match these filters. Try wider ranges, or clear the filters.`}
            action={{ label: "Clear filters", onClick: clearToFiltersButton }}
          />
        )}
        {hasRows && (
          <div className={layout === "mobile" ? table.mobileList : table.tableCard}>
            <VersionCandidateRows
              roleId={roleId}
              rows={result.candidates}
              layout={layout}
              caption={`Candidates evaluated with ${versionTitle(version.versionNumber)}, ${SORT_WORDS[query.sort].toLowerCase()}`}
              selected={selection.selectedIds}
              onToggle={selection.onToggle}
            />
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              matchingCount={result.matchingCount}
              totalCount={result.totalCount}
              hasActiveFilters={activeCount > 0}
              onPage={onPage}
            />
          </div>
        )}
      </div>
      {hasSelectionBar && layout === "mobile" && <div aria-hidden="true" className={styles.pinnedBarSpace} />}
    </>
  );
}

type FilterRowProps = {
  isOpen: boolean;
  activeCount: number;
  buttonRef: Ref<HTMLButtonElement>;
  onToggle: () => void;
  onClear: () => void;
};

// The shared Filters button under the heading (design), with "Clear filters" next to it while the
// container is closed and filters are applied (S4-B32, S6-B21).
function FilterRow({ isOpen, activeCount, buttonRef, onToggle, onClear }: FilterRowProps) {
  return (
    <div className={styles.filterRow}>
      <FiltersButton
        ref={buttonRef}
        isOpen={isOpen}
        activeCount={activeCount}
        controlsId={FILTER_PANEL_ID}
        onToggle={onToggle}
      />
      {!isOpen && activeCount > 0 && (
        <button type="button" onClick={onClear} className={styles.inlineClear}>
          Clear filters
        </button>
      )}
    </div>
  );
}

// A section-level error with Try again and no partial list (S6-E14); the criteria stay.
function CandidatesLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBlock
      level="section"
      icon={TriangleAlert}
      tone="error"
      title="Candidates couldn’t be loaded"
      description="The connection was interrupted before the list arrived. Nothing has been lost."
      isAlert
      action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
    />
  );
}

function CandidatesSkeleton() {
  return (
    <div className={table.tableCard}>
      <p role="status" className="visually-hidden">
        Loading candidates
      </p>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <div key={index} aria-hidden="true" className={table.skeletonRow}>
          <Skeleton width="var(--tl-checkbox-size)" height="var(--tl-checkbox-size)" />
          <Skeleton width="min(calc(var(--tl-space-12) * 2 + var(--tl-space-3)), 50%)" height="var(--tl-space-3_5)" />
          <Skeleton width="var(--tl-space-5)" height="var(--tl-space-2)" />
          <Skeleton width="calc(var(--tl-space-12) + var(--tl-space-3))" height="calc(var(--tl-space-2_5) + var(--tl-space-0_25))" />
        </div>
      ))}
    </div>
  );
}

function announcementFor(pending: Exclude<PendingAnnouncement, null>, data: VersionCandidatesData): string {
  if (pending === "clear") return "Filters cleared.";
  if (!data.result) return "";
  if (pending === "page") return `Page ${data.result.page} of ${data.result.pageCount}.`;
  return data.result.matchingCount > 0 ? `${candidatesText(data.result.matchingCount)} shown.` : "No candidates match.";
}
