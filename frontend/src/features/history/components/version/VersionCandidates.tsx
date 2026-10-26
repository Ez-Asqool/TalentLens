"use client";

import { Funnel, Inbox, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/Button";
import { FilterPanel } from "@/components/FilterPanel";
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

  function goTo(query: ListQuery, pending: PendingAnnouncement) {
    pendingAnnouncementRef.current = pending;
    router.push(addressFor(listQueryToSearch(query)), { scroll: false });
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
  // Only a change of the applied filters or sort remounts the panel (as on the candidate list).
  const panelKey = listQueryToSearch({ ...query, page: FIRST_PAGE });
  // While the filters in the address are invalid there is no list, so the version's count is used.
  const versionCandidateCount = result?.totalCount ?? version.evaluatedCandidateCount;
  // The selection bar is shown whenever the version has candidates (Spec 7 design), also when the
  // filters hide all of them; it is pinned to the bottom of the screen on mobile.
  const hasSelectionBar = versionCandidateCount > 0;
  const shownIds = new Set(result?.candidates.map((row) => row.candidateId) ?? []);

  return (
    <>
      {(result === null || hasCandidates) && (
        <FilterPanel
          key={panelKey}
          applied={query}
          addressErrors={data.filterErrors}
          isMobile={layout === "mobile"}
          sortWords={SORT_WORDS}
          onApply={onApply}
          onClear={onClear}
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
        {result !== null && result.totalCount === 0 && (
          <StateBlock icon={Inbox} tone="muted" title="No candidates were evaluated with this version yet" showRule isSectionHeading />
        )}
        {hasCandidates && !hasRows && (
          <StateBlock
            icon={SearchX}
            tone="muted"
            title="No candidates match"
            description={`None of the ${candidatesText(result.totalCount)} match these filters. Try wider ranges, or clear the filters.`}
            isSectionHeading
          >
            <Button variant="secondary" onClick={onClear} hasTabletTouchTarget>
              Clear filters
            </Button>
          </StateBlock>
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
              hasActiveFilters={activeFilterCount(query.filters) > 0}
              onPage={onPage}
            />
          </div>
        )}
      </div>
      {hasSelectionBar && layout === "mobile" && <div aria-hidden="true" className={styles.pinnedBarSpace} />}
    </>
  );
}

// Error block with Retry and no partial list (S6-E14, design frame V8); the criteria stay.
function CandidatesLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="Candidates couldn’t be loaded"
      description="The connection was interrupted before the list arrived. Nothing has been lost."
      isAlert
      isSectionHeading
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </StateBlock>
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
          <Skeleton width="18px" height="18px" />
          <Skeleton width="min(220px, 50%)" height="28px" />
          <Skeleton width="40px" height="16px" />
          <Skeleton width="120px" height="22px" />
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
