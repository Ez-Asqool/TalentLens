"use client";

import { useState } from "react";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { canCompare, notShownCount } from "../selection";
import type { SelectedCandidate } from "../types";
import type { ComparisonSelection } from "../useComparisonSelection";
import { ComparisonDialog } from "./ComparisonDialog";
import { SelectionBar } from "./SelectionBar";

type ComparisonControlsProps = {
  roleId: string;
  roleTitle: string;
  versionNumber: number;
  // The version's minimum years for the comparison's Experience row (S7-B22).
  minimumYears: number | null;
  comparisonSelection: ComparisonSelection;
  // The candidates in the rows on screen.
  shownIds: ReadonlySet<string>;
  versionCandidateCount: number;
  evaluationHref: (candidateId: string, evaluationId: string) => string;
  // Reads the version's list again, keeping the rows on screen meanwhile.
  onListChanged: () => void;
  onVersionMissing: () => void;
};

// The selection bar and the comparison popup of one version page (Spec 7). The popup is not a
// route, so a reload closes it and clears the selection (S7-B4).
export function ComparisonControls({
  roleId,
  roleTitle,
  versionNumber,
  minimumYears,
  comparisonSelection,
  shownIds,
  versionCandidateCount,
  evaluationHref,
  onListChanged,
  onVersionMissing,
}: ComparisonControlsProps) {
  const layout = useScreenLayout();
  const { selection, announcement, clear, remove } = comparisonSelection;
  // The selection when Compare was pressed; null while the popup is closed.
  const [compared, setCompared] = useState<SelectedCandidate[] | null>(null);

  function openComparison() {
    if (canCompare(selection.items.length)) setCompared(selection.items);
  }

  // Closing keeps the selection (S7-B5), except for candidates that are no longer available: they
  // leave it, and the list is read again so they leave the list too (S7-B10, design).
  function closeComparison(removedCandidateIds: string[]) {
    setCompared(null);
    if (removedCandidateIds.length === 0) return;
    remove(removedCandidateIds);
    onListChanged();
  }

  return (
    <>
      <SelectionBar
        selectedCount={selection.items.length}
        notShownCount={notShownCount(selection, shownIds)}
        versionCandidateCount={versionCandidateCount}
        isLimitShown={selection.isLimitShown}
        announcement={announcement}
        layout={layout}
        onClear={clear}
        onCompare={openComparison}
      />
      {compared && (
        <ComparisonDialog
          roleId={roleId}
          roleTitle={roleTitle}
          versionNumber={versionNumber}
          minimumYears={minimumYears}
          candidates={compared}
          evaluationHref={evaluationHref}
          onClose={closeComparison}
          onVersionMissing={onVersionMissing}
        />
      )}
    </>
  );
}
