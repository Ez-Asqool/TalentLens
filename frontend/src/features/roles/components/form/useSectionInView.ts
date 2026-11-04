"use client";

import { useCallback, useEffect, useState } from "react";
import { SECTION_KEYS, type SectionKey } from "../../form/formProgress";
import { sectionHeadingId, sectionId } from "./roleFormIds";

// A section is "in view" once its top passes this line under the top of the viewport. 120px under
// the content top in the design (Create Role.dc.html, onScroll), plus the shell header.
const ACTIVE_LINE_BELOW_HEADER = 120;
// Scrolled this close to the end counts as the end, so the last section can become current.
const BOTTOM_TOLERANCE = 4;

// The shell header's height, from its token (--tl-topbar).
function headerHeight(): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tl-topbar")) || 0;
}

function sectionAtScroll(): SectionKey {
  const activeLine = headerHeight() + ACTIVE_LINE_BELOW_HEADER;
  const scrollEnd = document.documentElement.scrollHeight - BOTTOM_TOLERANCE;
  const isAtBottom = window.innerHeight + window.scrollY >= scrollEnd;
  if (isAtBottom) return SECTION_KEYS[SECTION_KEYS.length - 1];
  let current = SECTION_KEYS[0];
  for (const key of SECTION_KEYS) {
    const section = document.getElementById(sectionId(key));
    if (section && section.getBoundingClientRect().top <= activeLine) current = key;
  }
  return current;
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The step indicator follows the window scroll; choosing a step scrolls to its section and moves
// focus to the section's heading (S2-B22).
export function useSectionInView(): [SectionKey, (section: SectionKey) => void] {
  const [current, setCurrent] = useState<SectionKey>(SECTION_KEYS[0]);

  useEffect(() => {
    function follow() {
      setCurrent(sectionAtScroll());
    }
    window.addEventListener("scroll", follow, { passive: true });
    return () => window.removeEventListener("scroll", follow);
  }, []);

  const choose = useCallback((section: SectionKey) => {
    setCurrent(section);
    document.getElementById(sectionId(section))?.scrollIntoView?.({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
    document.getElementById(sectionHeadingId(section))?.focus({ preventScroll: true });
  }, []);

  return [current, choose];
}
