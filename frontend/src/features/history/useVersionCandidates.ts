"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, SessionExpiredError, isNotFound } from "@/lib/api/errors";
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
import { listVersionCandidates } from "./api";
import type { VersionCandidatePage } from "./types";

export type VersionCandidatesData = {
  // Null when the filters in the address are invalid: no list is asked for (S6-B7, S4-B17).
  result: VersionCandidatePage | null;
  filterErrors: FilterErrors;
  // The address the data belongs to; it differs from the current one while a new page loads.
  search: string;
};

// The shared load states of a screen (lib/useLoader); this list keeps its own loader because of
// its address and its page correction.
export type VersionCandidatesView = LoadState<VersionCandidatesData>;

type VersionCandidates = {
  view: VersionCandidatesView;
  // A new address (filters, sort, page) is loading; the last list stays visible meanwhile.
  isUpdating: boolean;
  retry: () => void;
  // Reads the same address again while the rows stay on screen, for example after the comparison
  // found candidates that no longer exist (Spec 7).
  refresh: () => void;
};

// Loads one page of a version's candidates for the address in `search` (D-49). History is read
// only and the spec asks for no automatic refresh, so the list is read when the address changes
// and on Retry. When the backend shows another page than the one asked for (beyond the last,
// S6-E10, S6-E12), `onPageCorrected` gets the address of the page shown.
export function useVersionCandidates(
  roleId: string,
  versionNumber: number,
  search: string,
  onPageCorrected: (correctedSearch: string) => void,
): VersionCandidates {
  const query = useMemo(() => parseListQuery(new URLSearchParams(search), { hasStatusFilter: false }).query, [search]);
  const [view, setView] = useState<VersionCandidatesView>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const latestRequestRef = useRef(0);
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

  useEffect(() => {
    if (alreadyLoadedSearchRef.current === search) {
      alreadyLoadedSearchRef.current = null;
      return;
    }
    const requestId = ++latestRequestRef.current;
    loadPage(roleId, versionNumber, query, search).then(
      (data) => {
        if (latestRequestRef.current !== requestId) return;
        const shown = shownData(data, query);
        setView({ kind: "loaded", data: shown });
        if (shown.search !== search) {
          alreadyLoadedSearchRef.current = shown.search;
          onPageCorrectedRef.current(shown.search);
        }
      },
      (error: unknown) => {
        if (latestRequestRef.current !== requestId || error instanceof SessionExpiredError) return;
        setView({ kind: isNotFound(error) ? "notFound" : "error" });
      },
    );
  }, [roleId, versionNumber, query, search, attempt]);

  const retry = useCallback(() => {
    setView({ kind: "loading" });
    setAttempt((current) => current + 1);
  }, []);

  const refresh = useCallback(() => setAttempt((current) => current + 1), []);

  const isUpdating = view.kind === "loaded" && view.data.search !== search;
  return { view, isUpdating, retry, refresh };
}

// The data belongs to the address of the page the backend shows.
function shownData(data: VersionCandidatesData, query: ListQuery): VersionCandidatesData {
  if (!data.result || data.result.page === query.page) return data;
  return { ...data, search: listQueryToSearch({ ...query, page: data.result.page }) };
}

async function loadPage(
  roleId: string,
  versionNumber: number,
  query: ListQuery,
  search: string,
): Promise<VersionCandidatesData> {
  const browserErrors = validateFilters(query.filters);
  if (hasFilterErrors(browserErrors)) return { result: null, filterErrors: browserErrors, search };
  try {
    return { result: await listVersionCandidates(roleId, versionNumber, query), filterErrors: {}, search };
  } catch (error) {
    // The backend judged a filter differently from the browser: its rule codes are shown next to
    // the fields, and no list is shown (S4-B17).
    if (error instanceof ApiError && error.kind === "validation_failed") {
      return { result: null, filterErrors: filterErrorsFromApi(error.fields), search };
    }
    throw error;
  }
}
