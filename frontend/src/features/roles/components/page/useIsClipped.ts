import { useEffect, useRef, useState } from "react";

// Whether the content of a clipped region is taller than the region (D-89). It is measured only
// while the region is collapsed, because an expanded region shows everything; the last answer is
// kept while expanded, so the toggle that collapses it stays. It is measured again when the
// region or its content changes size (a resize, the row height, a re-wrap) and when the text
// changes.
export function useIsClipped<RegionElement extends HTMLElement>(text: string, isCollapsed: boolean) {
  const regionRef = useRef<RegionElement>(null);
  const [isClipped, setIsClipped] = useState(false);

  useEffect(() => {
    const region = regionRef.current;
    if (!region || !isCollapsed) return;
    // One pixel of slack: both heights are rounded, so a text that fits can differ by one.
    const measure = () => setIsClipped(region.scrollHeight > region.clientHeight + 1);
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(region);
    if (region.firstElementChild) observer.observe(region.firstElementChild);
    return () => observer.disconnect();
  }, [text, isCollapsed]);

  return { regionRef, isClipped };
}
