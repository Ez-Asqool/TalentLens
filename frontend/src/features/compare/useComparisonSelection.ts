"use client";

import { useCallback, useState } from "react";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { LIMIT_MESSAGE, selectedAnnouncement } from "./copy";
import { emptySelection, removeCandidates, toggleCandidate, type Selection } from "./selection";
import type { SelectedCandidate } from "./types";

export type ComparisonSelection = {
  selection: Selection;
  selectedIds: ReadonlySet<string>;
  // Text for the selection bar's polite live region (design copy, "Screen reader only").
  announcement: string;
  toggle: (candidate: SelectedCandidate) => void;
  clear: () => void;
  remove: (candidateIds: string[]) => void;
};

// The candidates ticked for comparison on one version page (S7-B1 to S7-B4). Held in memory only,
// so leaving or reloading the page clears it (no browser storage, NFR-14); a selection made on
// another version is not used (S7-AC5). Filters, sort, and page do not touch it (S7-AC4).
export function useComparisonSelection(versionKey: string): ComparisonSelection {
  const [stored, setStored] = useState<Selection>(() => emptySelection(versionKey));
  const [announcement, announce] = usePoliteAnnouncement();
  const selection = stored.versionKey === versionKey ? stored : emptySelection(versionKey);

  const toggle = useCallback(
    (candidate: SelectedCandidate) => {
      const next = toggleCandidate(selection, candidate);
      setStored(next);
      announce(next.isLimitShown ? LIMIT_MESSAGE : selectedAnnouncement(next.items.length));
    },
    [selection, announce],
  );

  const clear = useCallback(() => {
    setStored(emptySelection(versionKey));
    announce(selectedAnnouncement(0));
  }, [versionKey, announce]);

  const remove = useCallback(
    (candidateIds: string[]) => setStored(removeCandidates(selection, candidateIds)),
    [selection],
  );

  const selectedIds = new Set(selection.items.map((item) => item.candidateId));
  return { selection, selectedIds, announcement, toggle, clear, remove };
}
