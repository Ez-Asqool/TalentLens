"use client";

import { useSyncExternalStore } from "react";

// The three layouts of the designs: desktop from 960px, tablet from 600px, mobile below
// (--tl-bp-md and --tl-bp-sm). The candidate and History screens render different elements per
// layout (a table or cards, an embedded viewer or a file card, S4-B25), so the layout is known in
// code, not only in CSS: a viewer hidden by CSS would still load the file.
export type ScreenLayout = "desktop" | "tablet" | "mobile";

const TABLET_QUERY = "(max-width: 959px)";
const MOBILE_QUERY = "(max-width: 599px)";

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const queries = [window.matchMedia(TABLET_QUERY), window.matchMedia(MOBILE_QUERY)];
  queries.forEach((query) => query.addEventListener("change", onChange));
  return () => queries.forEach((query) => query.removeEventListener("change", onChange));
}

function currentLayout(): ScreenLayout {
  // A browser without matchMedia (or a test without it) gets the desktop layout.
  if (typeof window.matchMedia !== "function") return "desktop";
  if (window.matchMedia(MOBILE_QUERY).matches) return "mobile";
  if (window.matchMedia(TABLET_QUERY).matches) return "tablet";
  return "desktop";
}

function serverLayout(): ScreenLayout {
  return "desktop";
}

export function useScreenLayout(): ScreenLayout {
  return useSyncExternalStore(subscribe, currentLayout, serverLayout);
}
