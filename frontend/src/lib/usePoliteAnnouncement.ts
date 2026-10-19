import { useCallback, useState } from "react";

// Text for an aria-live="polite" region. The region is emptied first and filled on the next
// frame, so the same text is announced again (for example the same summary on two submits).
export function usePoliteAnnouncement(): [string, (text: string) => void] {
  const [announcement, setAnnouncement] = useState("");
  const announce = useCallback((text: string) => {
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(text));
  }, []);
  return [announcement, announce];
}
