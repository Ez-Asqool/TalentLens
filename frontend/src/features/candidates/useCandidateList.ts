"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { STATUS_REFRESH_INTERVAL_SECONDS } from "@/lib/constants";
import { getRoleContext, listCandidates } from "./api";
import {
  filterErrorsFromApi,
  hasFilterErrors,
  listQueryToSearch,
  parseListQuery,
  validateFilters,
  type FilterErrors,
  type ListQuery,
} from "./listQuery";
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

export type ListView =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "error" }
  | { kind: "loaded"; data: ListData };

type CandidateList = {
  view: ListView;
  // A new address (filters, sort, page) is loading; the last list stays visible meanwhile.
  isUpdating: boolean;
  // A manual refresh is running ("Refreshing…").
  isRefreshing: boolean;
  // The last refresh failed; the list shown may be out of date (S4-E13).
  hasRefreshFailed: boolean;
  // Refresh now; resolves true when the list was updated.
  refresh: () => Promise<boolean>;
  // "Retry" of the error state.
  retry: () => void;
};

const REFRESH_INTERVAL_MILLISECONDS = STATUS_REFRESH_INTERVAL_SECONDS * 1000;

// Loads the role and one page of its candidates for the address in `search` (D-49), and keeps
// it fresh: while a candidate on the page is `processing`, the page is read again every
// STATUS_REFRESH_INTERVAL_SECONDS with the same filters, sort, and page (S4-B6, S4-B19). It stops
// when none is processing. When the backend shows another page than the one asked for (beyond the
// last, S4-E15, S4-E16), `onPageCorrected` gets the address of the page shown.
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
  const roleRef = useRef<RoleContext | null>(null);
  // The corrected address of a page the backend already answered, so it is not loaded again.
  const alreadyLoadedSearchRef = useRef<string | null>(null);
  const onPageCorrectedRef = useRef(onPageCorrected);

  useEffect(() => {
    onPageCorrectedRef.current = onPageCorrected;
  }, [onPageCorrected]);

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
      if (latestRequestRef.current === requestId) setRefreshCount((count) => count + 1);
    }
  }, [roleId, query, showPage]);

  const refreshByHand = useCallback(async (): Promise<boolean> => {
    setIsRefreshing(true);
    const isUpdated = await refresh();
    setIsRefreshing(false);
    return isUpdated;
  }, [refresh]);

  const loadedData = view.kind === "loaded" ? view.data : null;
  const isUpdating = loadedData !== null && loadedData.search !== search;
  const hasProcessingRow = loadedData?.result?.candidates.some((row) => row.status === "processing") ?? false;

  useEffect(() => {
    if (!hasProcessingRow || isUpdating) return;
    const timer = setTimeout(() => void refresh(), REFRESH_INTERVAL_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [hasProcessingRow, isUpdating, refreshCount, refresh]);

  const retry = useCallback(() => {
    setView({ kind: "loading" });
    setAttempt((current) => current + 1);
  }, []);

  return { view, isUpdating, isRefreshing, hasRefreshFailed, refresh: refreshByHand, retry };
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

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.kind === "not_found";
}
