import type { Metadata } from "next";
import { EvaluationPage } from "@/features/history/components/evaluation/EvaluationPage";

export const metadata: Metadata = {
  title: "Evaluation · TalentLens",
};

// One stored evaluation of a candidate (screen 11, Spec 6).
export default async function EvaluationRoute({
  params,
}: PageProps<"/roles/[roleId]/candidates/[candidateId]/evaluations/[evaluationId]">) {
  const { roleId, candidateId, evaluationId } = await params;
  return <EvaluationPage roleId={roleId} candidateId={candidateId} evaluationId={evaluationId} />;
}
