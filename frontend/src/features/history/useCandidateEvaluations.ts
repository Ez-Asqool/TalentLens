"use client";

import { useCallback, useEffect, useRef } from "react";
import { useLoader, type LoadState } from "@/lib/useLoader";
import { listCandidateEvaluations } from "./api";
import type { CandidateEvaluationSummary } from "./types";

type CandidateEvaluationsList = {
  state: LoadState<CandidateEvaluationSummary[]>;
  retry: () => void;
};

// The Evaluations tab stays mounted once opened (keptPanels on the details page). The list is
// read once, with its loading and error states. Then it is read again silently each time the tab
// is shown again, or the page shows a newer latest evaluation while the tab is shown (a
// re-evaluation finished): the shown list stays until the answer replaces it, nothing is
// announced, and a failed read keeps the old list. One silent read runs at a time.
export function useCandidateEvaluations(
  roleId: string,
  candidateId: string,
  isShown: boolean,
  latestEvaluatedAt: string | null,
): CandidateEvaluationsList {
  const load = useCallback(() => listCandidateEvaluations(roleId, candidateId), [roleId, candidateId]);
  const { state, retry, replaceData } = useLoader(load);
  const isLoadedRef = useRef(false);
  const isRefreshingRef = useRef(false);
  const hasMountedRef = useRef(false);
  // The read whose answers are still wanted; null once the section is gone.
  const currentLoadRef = useRef<typeof load | null>(null);

  useEffect(() => {
    isLoadedRef.current = state.kind === "loaded";
  }, [state.kind]);

  useEffect(() => {
    currentLoadRef.current = load;
    return () => {
      currentLoadRef.current = null;
    };
  }, [load]);

  useEffect(() => {
    // The first opening is the loader's read.
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (!isShown || !isLoadedRef.current || isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    load()
      .then(
        (evaluations) => {
          if (currentLoadRef.current === load) replaceData(evaluations);
        },
        // On purpose: a failed silent read keeps the list on screen with no error; the next
        // opening reads again. An expired session is already sending the user to login.
        () => undefined,
      )
      .finally(() => {
        isRefreshingRef.current = false;
      });
  }, [isShown, latestEvaluatedAt, load, replaceData]);

  return { state, retry };
}
