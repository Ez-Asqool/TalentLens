"use client";

import { ComparisonControls } from "@/features/compare/components/ComparisonControls";
import { useComparisonSelection } from "@/features/compare/useComparisonSelection";
import { evaluationHref } from "@/features/history/addresses";
import { VersionDetailsPage } from "@/features/history/components/version/VersionDetailsPage";
import type { VersionCandidateRow, VersionSelectionContext } from "@/features/history/types";

type Props = {
  roleId: string;
  versionParam: string;
};

// Puts the history feature (the version page, Spec 6) and the compare feature (the selection and
// the popup, Spec 7) together, because a feature never imports another one (architecture.md
// section 10). This page owns the selection: it gives the ticks to the history list and the ticked
// candidates to the comparison.
export function VersionDetailsWithComparison({ roleId, versionParam }: Props) {
  const comparisonSelection = useComparisonSelection(versionParam);

  function toggle(row: VersionCandidateRow) {
    comparisonSelection.toggle({ candidateId: row.candidateId, name: row.name, email: row.email });
  }

  function renderSelection(context: VersionSelectionContext) {
    return (
      <ComparisonControls
        roleId={roleId}
        roleTitle={context.version.roleTitle}
        versionNumber={context.version.versionNumber}
        minimumYears={context.version.minimumYears}
        comparisonSelection={comparisonSelection}
        shownIds={context.shownIds}
        versionCandidateCount={context.versionCandidateCount}
        evaluationHref={(candidateId, evaluationId) => evaluationHref(roleId, candidateId, evaluationId)}
        onListChanged={context.refreshList}
        onVersionMissing={context.markVersionMissing}
      />
    );
  }

  return (
    <VersionDetailsPage
      roleId={roleId}
      versionParam={versionParam}
      selection={{ selectedIds: comparisonSelection.selectedIds, onToggle: toggle, render: renderSelection }}
    />
  );
}
