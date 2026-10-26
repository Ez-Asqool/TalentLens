import type { FitLabelCode } from "@/components/FitLabel";
import { apiRequest } from "@/lib/api/request";
import type { Comparison, ComparisonColumn } from "./types";

// The comparison endpoint (Spec 7, architecture.md section 4): a GET, so comparing changes no data
// (S7-B9, S7-AC17). The only place that knows the backend's field names.

type ComparisonColumnBody = {
  candidate_id: string;
  evaluation_id: string;
  name: string;
  email: string;
  score: number;
  fit_label: FitLabelCode;
  estimated_years: number | null;
  evaluated_at: string;
  summary: string;
  strengths: string[];
  gaps: string[];
  interview_focus: string[];
  newer_version: number | null;
};

type ComparisonBody = {
  role_title: string;
  version_number: number;
  status: "ready" | "too_few_left";
  candidates: ComparisonColumnBody[];
  removed: { candidate_id: string }[];
};

function toColumn(body: ComparisonColumnBody): ComparisonColumn {
  return {
    candidateId: body.candidate_id,
    evaluationId: body.evaluation_id,
    name: body.name,
    email: body.email,
    score: body.score,
    fitLabel: body.fit_label,
    estimatedYears: body.estimated_years,
    evaluatedAt: body.evaluated_at,
    summary: body.summary,
    strengths: body.strengths,
    gaps: body.gaps,
    interviewFocus: body.interview_focus,
    newerVersion: body.newer_version,
  };
}

// The ids are sent in selection order, one `candidate_id` each, so the columns come back in that
// order (S7-B6). The backend checks them again on every request (S7-B10).
export async function getComparison(roleId: string, versionNumber: number, candidateIds: string[]): Promise<Comparison> {
  const search = new URLSearchParams();
  candidateIds.forEach((candidateId) => search.append("candidate_id", candidateId));
  const body = await apiRequest<ComparisonBody>(
    `/roles/${encodeURIComponent(roleId)}/versions/${versionNumber}/comparison?${search.toString()}`,
  );
  return {
    roleTitle: body.role_title,
    versionNumber: body.version_number,
    status: body.status === "too_few_left" ? "tooFewLeft" : "ready",
    columns: body.candidates.map(toColumn),
    removedCandidateIds: body.removed.map((removed) => removed.candidate_id),
  };
}
