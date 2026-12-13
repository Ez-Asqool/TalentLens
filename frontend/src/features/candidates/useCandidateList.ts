"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ApiError, SessionExpiredError, isNotFound } from "@/lib/api/errors";
import { LIST_REFRESH_INTERVAL_SECONDS, STATUS_REFRESH_INTERVAL_SECONDS } from "@/lib/constants";
import { getRoleContext, listCandidates } from "./api";
import {
  filterErrorsFromApi,
  hasFilterErrors,
  listQueryToSearch,
  parseListQuery,
  validateFilters,
  type FilterErrors,
  type ListQuery,
} from "@/lib/listQuery";
import type { LoadState } from "@/lib/useLoader";
import type { CandidatePage, RoleContext } from "./types";

export type ListData = {
  role: RoleContext;
  // Null when the filters in the address are invalid: no list is asked for (S4-B17).
  result: CandidatePage | null;
  // Errors of the filters in the address, from the browser's check or the backend's answer.
  filterErrors: FilterErrors;
  // The address the data belongs to; it differs from the current one while a new page loads.
  search: string;
};

// The shared load states of a screen (lib/useLoader); this list keeps its own loader because of
// its refresh, its address, and its page correction.
export type ListView = LoadState<ListData>;

type CandidateList = {
  view: ListView;
  // A new address (filters, sort, page) is loading; the last list stays visible meanwhile.
  isUpdating: boolean;
  // A manual refresh is running ("Refreshing…").
  isRefreshing: boolean;
  // The last refresh failed; the list shown may be out of date (S4-E13).
  hasRefreshFailed: boolean;
  // The list refreshes by itself now: it is loaded and the tab is visible (S4-B6, S4-B29).
  isAutoRefreshing: boolean;
  // Refresh now; resolves true when the list was updated.
  refresh: () => Promise<boolean>;
  // "Try again" of the error state.
  retry: () => void;
};

const PROCESSING_INTERVAL_MILLISECONDS = STATUS_REFRESH_INTERVAL_SECONDS * 1000;
const LIST_INTERVAL_MILLISECONDS = LIST_REFRESH_INTERVAL_SECONDS * 1000;

// Loads the role and one page of its candidates for the address in `search` (D-49), and keeps
// it fresh while the tab is visible (S4-B6, D-56): the page is read again with the same filters,
// sort, and page (S4-B19) every STATUS_REFRESH_INTERVAL_SECONDS while a candidate on it is
// `processing`, otherwise every LIST_REFRESH_INTERVAL_SECONDS, and once at once when the tab or
// the window comes back (S4-B27). One timer at a time; a hidden tab does not refresh. When the
// backend shows another page than the one asked for (beyond the last, S4-E15, S4-E16),
// `onPageCorrected` gets the address of the page shown.
export function useCandidateList(
  roleId: string,
  search: string,
  onPageCorrected: (correctedSearch: string) => void,
): CandidateList {
  const query = useMemo(() => parseListQuery(new URLSearchParams(search)).query, [search]);
  const [view, setView] = useState<ListView>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasRefreshFailed, setHasRefreshFailed] = useState(false);
  // Counts finished refreshes, so the timer is set again after each one.
  const [refreshCount, setRefreshCount] = useState(0);

  // Only the answer of the latest request is used; an older one (a refresh that was overtaken
  // by a new address, for example) is ignored.
  const latestRequestRef = useRef(0);
  // Refreshes still waiting for their answer, so returning to the tab (which fires both a
  // visibility and a focus event) asks only once (S4-E24).
  const refreshesInFlightRef = useRef(0);
  const roleRef = useRef<RoleContext | null>(null);
  // The corrected address of a page the backend already answered, so it is not loaded again.
  const alreadyLoadedSearchRef = useRef<string | null>(null);
  const onPageCorrectedRef = useRef(onPageCorrected);

  useEffect(() => {
    onPageCorrectedRef.current = onPageCorrected;
  }, [onPageCorrected]);

  // Leaving the page makes every answer still on its way a stale one, so it neither shows a list
  // nor corrects the address of a page the user has left (CR-1, as useCandidateRefresh).
  useEffect(() => {
    const requests = latestRequestRef;
    return () => {
      requests.current += 1;
    };
  }, []);

  const showPage = useCallback(
    (result: CandidatePage, askedQuery: ListQuery) => {
      const shownSearch = listQueryToSearch({ ...askedQuery, page: result.page });
      setView((current) =>
        current.kind === "loaded" ? { kind: "loaded", data: { ...current.data, result, search: shownSearch } } : current,
      );
      if (result.page !== askedQuery.page) {
        alreadyLoadedSearchRef.current = shownSearch;
        onPageCorrectedRef.current(shownSearch);
      }
    },
    [],
  );

  useEffect(() => {
    if (alreadyLoadedSearchRef.current === search) {
      alreadyLoadedSearchRef.current = null;
      return;
    }
    const requestId = ++latestRequestRef.current;
    const knownRole = roleRef.current?.id === roleId ? roleRef.current : null;

    loadListData(roleId, query, search, knownRole).then(
      (data) => {
        if (latestRequestRef.current !== requestId) return;
        roleRef.current = data.role;
        setView({ kind: "loaded", data });
        setIsRefreshing(false);
        setHasRefreshFailed(false);
        if (data.result) showPage(data.result, query);
      },
      (error: unknown) => {
        if (latestRequestRef.current !== requestId || error instanceof SessionExpiredError) return;
        setIsRefreshing(false);
        setView({ kind: isNotFound(error) ? "notFound" : "error" });
      },
    );
  }, [roleId, query, search, attempt, showPage]);

  const refresh = useCallback(async (): Promise<boolean> => {
    const requestId = ++latestRequestRef.current;
    refreshesInFlightRef.current += 1;
    try {
      const result = await listCandidates(roleId, query);
      if (latestRequestRef.current !== requestId) return false;
      showPage(result, query);
      setHasRefreshFailed(false);
      return true;
    } catch (error) {
      if (latestRequestRef.current !== requestId || error instanceof SessionExpiredError) return false;
      // The role was deleted meanwhile (S4-E9): its candidates are gone too.
      if (isNotFound(error)) setView({ kind: "notFound" });
      else setHasRefreshFailed(true);
      return false;
    } finally {
      refreshesInFlightRef.current -= 1;
      if (latestRequestRef.current === requestId) setRefreshCount((count) => count + 1);
    }
  }, [roleId, query, showPage]);

  const loadedData = view.kind === "loaded" ? view.data : null;
  const isUpdating = loadedData !== null && loadedData.search !== search;

  // While a new address loads, its answer is the refresh: a second request would replace it, and
  // a failure of that request would leave the old list dimmed (CR-3).
  const refreshByHand = useCallback(async (): Promise<boolean> => {
    if (isUpdating) return false;
    setIsRefreshing(true);
    const isUpdated = await refresh();
    setIsRefreshing(false);
    return isUpdated;
  }, [refresh, isUpdating]);

  const hasProcessingRow = loadedData?.result?.candidates.some((row) => row.status === "processing") ?? false;
  const isTabVisible = useTabVisible();
  // No list is asked for while the filters in the address are invalid (S4-B17), so none is
  // refreshed either. The empty and no-match states do refresh, so a new application appears.
  const canRefresh = loadedData !== null && loadedData.result !== null && !isUpdating;
  const isAutoRefreshing = canRefresh && isTabVisible;

  // The timer is set again after every refresh (refreshCount) and cleared by every change, so
  // only one runs, also after a change of filters, sort, or page.
  useEffect(() => {
    if (!isAutoRefreshing) return;
    const delay = hasProcessingRow ? PROCESSING_INTERVAL_MILLISECONDS : LIST_INTERVAL_MILLISECONDS;
    const timer = setTimeout(() => void refresh(), delay);
    return () => clearTimeout(timer);
  }, [isAutoRefreshing, hasProcessingRow, refreshCount, refresh]);

  useEffect(() => {
    if (!canRefresh) return;
    function refreshOnReturn() {
      if (document.visibilityState === "hidden" || refreshesInFlightRef.current > 0) return;
      void refresh();
    }
    document.addEventListener("visibilitychange", refreshOnReturn);
    window.addEventListener("focus", refreshOnReturn);
    return () => {
      document.removeEventListener("visibilitychange", refreshOnReturn);
      window.removeEventListener("focus", refreshOnReturn);
    };
  }, [canRefresh, refresh]);

  const retry = useCallback(() => {
    setView({ kind: "loading" });
    setAttempt((current) => current + 1);
  }, []);

  return { view, isUpdating, isRefreshing, hasRefreshFailed, isAutoRefreshing, refresh: refreshByHand, retry };
}

function subscribeToVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

// Whether the browser tab is visible; a hidden tab does not refresh (S4-B6).
function useTabVisible(): boolean {
  return useSyncExternalStore(
    subscribeToVisibility,
    () => document.visibilityState !== "hidden",
    () => true,
  );
}

async function loadListData(
  roleId: string,
  query: ListQuery,
  search: string,
  knownRole: RoleContext | null,
): Promise<ListData> {
  const browserErrors = validateFilters(query.filters);
  const [role, list] = await Promise.all([
    knownRole ?? getRoleContext(roleId),
    hasFilterErrors(browserErrors) ? null : listOrFilterErrors(roleId, query),
  ]);
  if (list === null) return { role, result: null, filterErrors: browserErrors, search };
  return { role, result: list.result, filterErrors: list.filterErrors, search };
}

// A `validation_failed` answer means the backend judged a filter differently from the browser:
// its rule codes are shown next to the fields, and no list is shown (S4-B17).
async function listOrFilterErrors(
  roleId: string,
  query: ListQuery,
): Promise<{ result: CandidatePage | null; filterErrors: FilterErrors }> {
  try {
    return { result: await listCandidates(roleId, query), filterErrors: {} };
  } catch (error) {
    if (error instanceof ApiError && error.kind === "validation_failed") {
      return { result: null, filterErrors: filterErrorsFromApi(error.fields) };
    }
    throw error;
  }
}
