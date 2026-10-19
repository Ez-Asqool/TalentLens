"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";

export type LoadState<Data> =
  | { kind: "loading" }
  | { kind: "loaded"; data: Data }
  | { kind: "notFound" }
  | { kind: "error" };

type Loader<Data> = {
  state: LoadState<Data>;
  // "Try again": shows the loading state and loads again.
  retry: () => void;
  // Replaces the loaded data with an answer of a later change (D-49).
  replaceData: (data: Data) => void;
  // A later change found the resource gone (deleted in another tab): show Not found.
  markNotFound: () => void;
};

// Loads one resource when the screen opens (D-49). An answer that arrives after the screen
// moved on is ignored. A "not found" answer is its own state, shown as the Not found page
// (S1-B6). When the session expired the screen stays in loading: the session check is already
// sending the user to login (S1-E1).
export function useLoader<Data>(load: () => Promise<Data>): Loader<Data> {
  const [state, setState] = useState<LoadState<Data>>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    load().then(
      (data) => {
        if (isCurrent) setState({ kind: "loaded", data });
      },
      (error: unknown) => {
        if (!isCurrent || error instanceof SessionExpiredError) return;
        const isNotFound = error instanceof ApiError && error.kind === "not_found";
        setState({ kind: isNotFound ? "notFound" : "error" });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((current) => current + 1);
  }, []);

  const replaceData = useCallback((data: Data) => setState({ kind: "loaded", data }), []);
  const markNotFound = useCallback(() => setState({ kind: "notFound" }), []);

  return { state, retry, replaceData, markNotFound };
}
