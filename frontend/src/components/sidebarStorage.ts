// The one browser-storage value besides the session (UI-B4, NFR-14): whether the desktop sidebar
// is pinned open or closed. Per browser, not per account, and no personal or candidate data.
// Storage can be blocked (private modes, site settings): every access is wrapped, and a blocked
// or unknown value starts expanded.

export type SidebarState = "expanded" | "collapsed";

export const SIDEBAR_STORAGE_KEY = "talentlens.sidebar";

export function readSidebarState(): SidebarState {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "collapsed" ? "collapsed" : "expanded";
  } catch {
    return "expanded";
  }
}

export function writeSidebarState(state: SidebarState): void {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, state);
  } catch {
    // Blocked storage: the choice holds for this page view only, which UI-B4 allows.
  }
}
