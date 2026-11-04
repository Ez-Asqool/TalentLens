"use client";

import { useCallback, useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS, SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS } from "@/lib/constants";

export type SidebarPeek = {
  isPeeking: boolean;
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
  onFocus: () => void;
  onBlur: (event: FocusEvent<HTMLElement>) => void;
  // A choice in the peek: it folds back at once and stays closed until the pointer and focus
  // have left, so the page that opens is not covered.
  closeAfterChoice: () => void;
};

// The peek of the collapsed rail (UI-B3, UI-AC3). A mouse that stays SIDEBAR_PEEK_OPEN_DELAY
// opens it, keyboard focus inside opens it at once, and it closes SIDEBAR_PEEK_CLOSE_DELAY after
// both the pointer and focus are outside. Touch and pen never open it (architecture "Peek").
export function useSidebarPeek(isEnabled: boolean): SidebarPeek {
  const [isPeeking, setIsPeeking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPointerInside = useRef(false);
  const isFocusInside = useRef(false);
  const isSuppressed = useRef(false);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const later = useCallback(
    (delay: number, nextPeeking: boolean) => {
      clearTimer();
      timer.current = setTimeout(() => setIsPeeking(nextPeeking), delay);
    },
    [clearTimer],
  );

  const closeWhenOutside = useCallback(() => {
    if (isPointerInside.current || isFocusInside.current) return;
    isSuppressed.current = false;
    later(SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS, false);
  }, [later]);

  // Pinned open or switched to the drawer: the peek ends, so collapsing again starts closed.
  const [wasEnabled, setWasEnabled] = useState(isEnabled);
  if (wasEnabled !== isEnabled) {
    setWasEnabled(isEnabled);
    if (!isEnabled) setIsPeeking(false);
  }

  useEffect(() => {
    if (!isEnabled) clearTimer();
  }, [isEnabled, clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  function onPointerEnter(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    isPointerInside.current = true;
    if (!isEnabled || isSuppressed.current) return;
    if (isPeeking) clearTimer();
    else later(SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS, true);
  }

  function onPointerLeave(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    isPointerInside.current = false;
    if (!isPeeking) clearTimer();
    closeWhenOutside();
  }

  function onFocus() {
    isFocusInside.current = true;
    if (!isEnabled || isSuppressed.current) return;
    clearTimer();
    setIsPeeking(true);
  }

  function onBlur(event: FocusEvent<HTMLElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    isFocusInside.current = false;
    closeWhenOutside();
  }

  function closeAfterChoice() {
    clearTimer();
    isSuppressed.current = true;
    setIsPeeking(false);
  }

  return { isPeeking: isEnabled && isPeeking, onPointerEnter, onPointerLeave, onFocus, onBlur, closeAfterChoice };
}
