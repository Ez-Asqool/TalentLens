"use client";

import { createContext, useContext, useEffect } from "react";

// What a page can ask of the app shell (architecture section 10, "Shared interface").
export type ShellActions = {
  // Reloads the roles and versions the sidebar shows, after a change the page made.
  refresh: () => void;
  // Hides the current-place mark until the returned function is called (UI-B5). Counted, so two
  // states that overlap during a page change cannot show the mark too early.
  hidePlace: () => () => void;
};

export const ShellContext = createContext<ShellActions | null>(null);

function doNothing() {}

// The sidebar's refresh. Outside the shell (a page test, for example) it does nothing.
export function useShellRefresh(): () => void {
  return useContext(ShellContext)?.refresh ?? doNothing;
}

// Called by every not-found and error state of a recruiter page: while it is shown, no sidebar
// item carries aria-current (UI-B5, UI-AC6). isShown lets a page that draws its error state
// inline pass the condition. Outside the shell it does nothing.
export function useHideShellPlace(isShown = true): void {
  const hidePlace = useContext(ShellContext)?.hidePlace;
  useEffect(() => (isShown ? hidePlace?.() : undefined), [hidePlace, isShown]);
}
