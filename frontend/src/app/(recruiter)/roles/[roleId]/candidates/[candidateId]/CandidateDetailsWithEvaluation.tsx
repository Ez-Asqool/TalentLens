"use client";

import { CandidateDetailsPage, type EvaluationAreaContext } from "@/features/candidates/components/details/CandidateDetailsPage";
import { EvaluationPanel } from "@/features/evaluations/components/EvaluationPanel";
import { CandidateEvaluations } from "@/features/history/components/evaluations/CandidateEvaluations";

type Props = {
  roleId: string;
  candidateId: string;
};

// Puts the candidates feature (the details page, Spec 4), the evaluations feature (the panel,
// Spec 5), and the history feature (the Evaluations section, Spec 6) together, because a feature
// never imports another one (architecture.md section 10). A client component, so the page can
// hand the panel its data and its refresh.
export function CandidateDetailsWithEvaluation({ roleId, candidateId }: Props) {
  return (
    <CandidateDetailsPage
      roleId={roleId}
      candidateId={candidateId}
      renderEvaluation={(context) => <EvaluationArea roleId={roleId} context={context} />}
      renderEvaluations={(candidate, isShown) => (
        <CandidateEvaluations
          roleId={roleId}
          candidateId={candidate.id}
          latestEvaluatedAt={candidate.evaluation?.evaluatedAt ?? null}
          isShown={isShown}
        />
      )}
    />
  );
}

function EvaluationArea({ roleId, context }: { roleId: string; context: EvaluationAreaContext }) {
  const { candidate, refresh, markCandidateMissing } = context;
  return (
    <EvaluationPanel
      roleId={roleId}
      candidateId={candidate.id}
      isProcessing={candidate.status === "processing"}
      evaluation={candidate.evaluation}
      isReEvaluationRunning={candidate.reEvaluationRunning}
      isLimitReached={candidate.evaluationLimitReached}
      lastFailure={candidate.lastFailure}
      onRefresh={refresh}
      onCandidateMissing={markCandidateMissing}
    />
  );
}
