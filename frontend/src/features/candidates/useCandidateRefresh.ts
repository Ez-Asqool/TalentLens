"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { STATUS_REFRESH_INTERVAL_SECONDS } from "@/lib/constants";
import type { CandidateDetail } from "./types";

const REFRESH_INTERVAL_MILLISECONDS = STATUS_REFRESH_INTERVAL_SECONDS * 1000;

// Keeps the details page fresh while the candidate's evaluation runs (architecture.md section 10,
// S4-AC3 and S4-AC4 on the details page): it is read again every STATUS_REFRESH_INTERVAL_SECONDS
// while the status is `processing` or a re-evaluation runs, and the reading stops when neither is
// true. A failed read keeps the page as it is and the next interval tries again; a "not found"
// answer shows Not found (the candidate was deleted meanwhile, S4-E2). Only the candidate is read:
// the CV link is not asked for again. Returns a refresh to run now (after Re-evaluate). Once
// `isStopped` (the page deleted the candidate), no read starts and an answer still on its way is
// ignored, so its "not found" cannot show Not found while the list opens (CR-4).
export function useCandidateRefresh(
  load: () => Promise<CandidateDetail>,
  candidate: CandidateDetail | null,
  replaceData: (candidate: CandidateDetail) => void,
  markNotFound: () => void,
  isStopped: boolean,
): () => Promise<void> {
  // Counts finished reads, so the timer is set again after each one, also after a failed one.
  const [finishedReads, setFinishedReads] = useState(0);
  // Only the answer of the latest read is used; one that arrives after the page closed is ignored.
  const latestReadRef = useRef(0);

  useEffect(() => {
    const reads = latestReadRef;
    return () => {
      reads.current += 1;
    };
  }, []);

  useEffect(() => {
    if (isStopped) latestReadRef.current += 1;
  }, [isStopped]);

  const refresh = useCallback(async () => {
    const readId = ++latestReadRef.current;
    try {
      const fresh = await load();
      if (readId === latestReadRef.current) replaceData(fresh);
    } catch (error) {
      if (readId !== latestReadRef.current || error instanceof SessionExpiredError) return;
      if (error instanceof ApiError && error.kind === "not_found") markNotFound();
    } finally {
      if (readId === latestReadRef.current) setFinishedReads((count) => count + 1);
    }
  }, [load, replaceData, markNotFound]);

  const isEvaluationRunning =
    !isStopped && candidate !== null && (candidate.status === "processing" || candidate.reEvaluationRunning);

  useEffect(() => {
    if (!isEvaluationRunning) return;
    const timer = setTimeout(() => void refresh(), REFRESH_INTERVAL_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [isEvaluationRunning, finishedReads, refresh]);

  return refresh;
}
