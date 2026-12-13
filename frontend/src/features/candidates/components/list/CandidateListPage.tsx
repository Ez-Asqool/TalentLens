"use client";

import { Funnel } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FILTER_APPLY_ID, FILTER_CLEAR_ID, FilterPanel } from "@/components/FilterPanel";
import { RoleNotFound } from "@/components/NotFoundStates";
import { Pagination } from "@/components/Pagination";
import { candidatesText } from "@/lib/countText";
import {
  DEFAULT_FILTERS,
  FIRST_PAGE,
  activeFilterCount,
  listQueryToSearch,
  parseListQuery,
  type ListFilters,
  type ListQuery,
} from "@/lib/listQuery";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { SORT_WORDS } from "../../labels";
import { STATUS_OPTIONS } from "../CandidateStatusLabel";
import type { SortOrder } from "../../types";
import { useCandidateList, type ListData } from "../../useCandidateList";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { CandidateRows } from "./CandidateRows";
import { CountRow, ListHeader } from "./ListHeader";
import { EmptyList, ListLoadError, ListSkeleton, NoMatches } from "./ListStates";
import table from "@/components/CandidateTable.module.css";
import styles from "./CandidateList.module.css";

// What a finished action announces once its page has arrived (design copy).
type PendingAnnouncement = "apply" | "clear" | "page" | null;

// The candidate list of one role (screen 9, Spec 4). The address holds the filters, sort, and
// page (S4-B18, S4-B22), so reload and Back keep them; every change pushes a new address. Each
// state has exactly one h1 (UI-B10).
export function CandidateListPage({ roleId }: { roleId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const layout = useScreenLayout();
  const parsed = useMemo(() => parseListQuery(new URLSearchParams(searchParams.toString())), [searchParams]);
  const search = listQueryToSearch(parsed.query);
  const [announcement, announce] = usePoliteAnnouncement();
  const pendingAnnouncementRef = useRef<PendingAnnouncement>(null);

  const addressFor = useCallback((nextSearch: string) => (nextSearch ? `${pathname}?${nextSearch}` : pathname), [pathname]);
  const replaceSearch = useCallback(
    (nextSearch: string) => router.replace(addressFor(nextSearch), { scroll: false }),
    [router, addressFor],
  );
  const list = useCandidateList(roleId, search, replaceSearch);

  // An unknown status, fit, or sort, or a bad page, was replaced by its default: show that in
  // the address too (S4-E16).
  useEffect(() => {
    if (parsed.needsRewrite) replaceSearch(search);
  }, [parsed.needsRewrite, replaceSearch, search]);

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
    // already the answer (CR-19). A pending text would otherwise wait for the next refresh.
    if (nextSearch === search && loadedData?.search === search) {
      announce(announcementFor(pending, loadedData));
      return;
    }
    pendingAnnouncementRef.current = pending;
    router.push(addressFor(nextSearch), { scroll: false });
  }

  // Applying, clearing, and changing the sort return to page 1 (S4-B18, S4-B22).
  const apply = (filters: ListFilters, sort: SortOrder) => goTo({ filters, sort, page: FIRST_PAGE }, "apply");
  // Clear filters keeps the applied sort (S4-B22).
  const clear = () => goTo({ filters: DEFAULT_FILTERS, sort: parsed.query.sort, page: FIRST_PAGE }, "clear");
  const showPage = (page: number) => goTo({ ...parsed.query, page }, "page");

  function refreshByHand() {
    void list.refresh().then((isUpdated) => {
      if (isUpdated) announce("List updated.");
    });
  }

  return (
    <div className={styles.page}>
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      {list.view.kind === "loading" && <ListSkeleton layout={layout} />}
      {list.view.kind === "error" && <ListLoadError onRetry={list.retry} />}
      {list.view.kind === "notFound" && <RoleNotFound />}
      {loadedData && (
        <LoadedList
          data={loadedData}
          query={parsed.query}
          search={search}
          roleId={roleId}
          isUpdating={list.isUpdating}
          isAutoRefreshing={list.isAutoRefreshing}
          isRefreshing={list.isRefreshing}
          hasRefreshFailed={list.hasRefreshFailed}
          onRefresh={refreshByHand}
          onApply={apply}
          onClear={clear}
          onPage={showPage}
        />
      )}
    </div>
  );
}

type LoadedListProps = {
  data: ListData;
  query: ListQuery;
  search: string;
  roleId: string;
  isUpdating: boolean;
  isAutoRefreshing: boolean;
  isRefreshing: boolean;
  hasRefreshFailed: boolean;
  onRefresh: () => void;
  onApply: (filters: ListFilters, sort: SortOrder) => void;
  onClear: () => void;
  onPage: (page: number) => void;
};

function LoadedList({
  data,
  query,
  search,
  roleId,
  isUpdating,
  isAutoRefreshing,
  isRefreshing,
  hasRefreshFailed,
  onRefresh,
  onApply,
  onClear,
  onPage,
}: LoadedListProps) {
  const layout = useScreenLayout();
  const { role, result } = data;
  const hasCandidates = result !== null && result.totalCount > 0;
  const hasRows = result !== null && result.candidates.length > 0;
  const activeCount = activeFilterCount(query.filters);
  // The filter container is closed when the page opens (S4-B32). Invalid filters in the address
  // (result null) keep it open, so their inline messages are visible (S4-B17); the design shows
  // no Filters button in that state. It is drawn in its first state with no transition, so a page
  // that opens with invalid values shows the panel at once.
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const isPanelShown = result === null || isPanelOpen;
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  // The panel keeps typed but unapplied values across a refresh, also when the refresh moves the
  // list to another page (S4-E15): only a change of the applied filters or sort remounts it.
  const panelKey = listQueryToSearch({ ...query, page: FIRST_PAGE });
  const detailsHref = (candidateId: string) =>
    `/roles/${roleId}/candidates/${candidateId}${search ? `?${search}` : ""}`;

  // New applied values remount the panel (panelKey), which drops the focus: the effect below
  // gives it to the button with this id in the new panel.
  const focusAfterRemountRef = useRef<string | null>(null);
  function remountFocus(filters: ListFilters, sort: SortOrder, buttonId: string): string | null {
    return listQueryToSearch({ filters, sort, page: FIRST_PAGE }) !== panelKey ? buttonId : null;
  }

  // Apply keeps the container open with focus on Apply (product owner decision, replacing the
  // design's close on Apply). It also stays open after an Apply from invalid address values,
  // which had opened it by themselves.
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
    <div className={`tl-enter ${styles.loaded}`}>
      <ListHeader roleTitle={role.title}>
        <CountRow
          totalCount={result?.totalCount ?? null}
          filters={
            hasCandidates
              ? {
                  isOpen: isPanelOpen,
                  activeCount,
                  onToggle: () => setIsPanelOpen((current) => !current),
                  onClear: clearToFiltersButton,
                }
              : null
          }
          filtersButtonRef={filtersButtonRef}
          isAutoUpdating={isAutoRefreshing}
          isRefreshing={isRefreshing}
          isUpdating={isUpdating}
          hasRefreshFailed={hasRefreshFailed}
          onRefresh={onRefresh}
          isMobile={layout === "mobile"}
        />
      </ListHeader>
      {(result === null || hasCandidates) && (
        <FilterPanel
          key={panelKey}
          applied={query}
          addressErrors={data.filterErrors}
          statusOptions={STATUS_OPTIONS}
          sortWords={SORT_WORDS}
          onApply={applyKeepingOpen}
          onClear={clearFromPanel}
          isOpen={isPanelShown}
        />
      )}
      <div aria-busy={isUpdating} className={isUpdating ? styles.updating : undefined}>
        {result === null && <FixFiltersLine />}
        {result !== null && result.totalCount === 0 && <EmptyList role={role} />}
        {hasCandidates && !hasRows && <NoMatches totalCount={result.totalCount} onClear={clearToFiltersButton} />}
        {hasRows && (
          <div className={layout === "mobile" ? table.mobileList : table.tableCard}>
            <CandidateRows
              rows={result.candidates}
              layout={layout}
              caption={`Candidates for ${role.title}, ${SORT_WORDS[query.sort].toLowerCase()}`}
              detailsHref={detailsHref}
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
    </div>
  );
}

// Invalid filters from the page address: their errors are in the panel and no list is asked for
// (S4-B17, design frame L12).
function FixFiltersLine() {
  return (
    <p className={styles.fixFilters}>
      <Funnel aria-hidden="true" size={16} />
      Fix the filters to see candidates.
    </p>
  );
}

function announcementFor(pending: Exclude<PendingAnnouncement, null>, data: ListData): string {
  if (pending === "clear") return "Filters cleared.";
  if (!data.result) return "";
  if (pending === "page") return `Page ${data.result.page} of ${data.result.pageCount}.`;
  return data.result.matchingCount > 0 ? `${candidatesText(data.result.matchingCount)} shown.` : "No candidates match.";
}
