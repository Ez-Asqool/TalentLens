"use client";

import { useEffect, useRef } from "react";
import type { LoadState } from "@/lib/useLoader";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";

// A History screen announces its content after Retry only ("Versions loaded.", "Evaluation
// loaded.", design copy), not on the first load.
export function useRetryAnnouncement<Data>(state: LoadState<Data>, text: string, retry: () => void) {
  const [announcement, announce] = usePoliteAnnouncement();
  const isRetryingRef = useRef(false);

  useEffect(() => {
    if (state.kind !== "loaded" || !isRetryingRef.current) return;
    isRetryingRef.current = false;
    announce(text);
  }, [state.kind, text, announce]);

  function retryAndAnnounce() {
    isRetryingRef.current = true;
    retry();
  }

  return { announcement, retry: retryAndAnnounce };
}
