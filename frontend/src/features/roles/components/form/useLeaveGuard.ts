"use client";

import { useEffect, useRef } from "react";

// Asks before leaving a form with unsaved changes (S2-E21).
// - A click on any link of this app (the shell header and sidebar) is stopped and handed to
//   onLeaveAttempt with its address, so the form can show the discard dialog.
// - Reloading or closing the tab gets the browser's own prompt (a custom dialog is not allowed).
// - Known limit: the browser's Back button cannot be held for a custom dialog in the App Router,
//   so it leaves without asking.
export function useLeaveGuard(hasUnsavedChanges: boolean, onLeaveAttempt: (href: string) => void) {
  const onLeaveAttemptRef = useRef(onLeaveAttempt);

  useEffect(() => {
    onLeaveAttemptRef.current = onLeaveAttempt;
  }, [onLeaveAttempt]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    function handleClick(event: MouseEvent) {
      const href = inAppLinkTarget(event);
      if (href === null) return;
      // Capture phase: runs before Next's link handler, so the navigation never starts.
      event.preventDefault();
      event.stopPropagation();
      onLeaveAttemptRef.current(href);
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    document.addEventListener("click", handleClick, true);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);
}

// The in-app address of a plain left click on a link, or null for anything else (a new tab,
// another site, a click that is not on a link).
function inAppLinkTarget(event: MouseEvent): string | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return null;
  const url = new URL(link.href);
  if (url.origin !== window.location.origin) return null;
  // A link to a place on this page (the error summary, the section steps) does not leave it.
  const isSamePage = url.pathname === window.location.pathname && url.search === window.location.search;
  if (isSamePage && url.hash) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
