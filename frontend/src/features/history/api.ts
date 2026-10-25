import type { FitLabelCode } from "@/components/FitLabel";
import { apiRequest } from "@/lib/api/request";
import { listQueryToSearch, type ListQuery } from "@/lib/listQuery";
import type {
  CandidateEvaluationSummary,
  EvaluationDetail,
  VersionCandidatePage,
  VersionCandidateRow,
  VersionDetail,
  VersionList,
  VersionSummary,
} from "./types";

// The History endpoints (Spec 6, architecture.md section 4), all GET (S6-B14). The only place
// that knows the backend's field names. Each mapper copies the fields it names and nothing else.

type VersionSummaryBody = {
  version_number: number;
  created_at: string;
  is_current: boolean;
  evaluated_candidate_count: number;
};

type VersionListBody = {
  role_title: string;
  current_version: number;
  versions: VersionSummaryBody[];
};

type VersionDetailBody = VersionSummaryBody & {
  role_title: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  minimum_years: number | null;
  custom_criteria: { name: string; description: string }[];
};

type VersionCandidateRowBody = {
  candidate_id: string;
  evaluation_id: string;
  name: string;
  email: string;
  score: number;
  fit_label: FitLabelCode;
  estimated_years: number | null;
  evaluated_at: string;
  newer_version: number | null;
};

type VersionCandidatePageBody = {
  candidates: VersionCandidateRowBody[];
  page: number;
  page_count: number;
  page_size: number;
  matching_count: number;
  total_count: number;
};

type CandidateEvaluationBody = {
  id: string;
  evaluated_at: string;
  score: number;
  fit_label: FitLabelCode;
  criteria_version: number;
  is_latest: boolean;
};

type EvaluationDetailBody = {
  id: string;
  candidate_id: string;
  candidate_name: string;
  score: number;
  fit_label: FitLabelCode;
  summary: string;
  strengths: string[];
  gaps: string[];
  interview_focus: string[];
  estimated_years: number | null;
  criteria_version: number;
  evaluated_at: string;
  text_truncated: boolean;
  criteria_outdated: boolean;
  is_latest: boolean;
};

function rolePath(roleId: string): string {
  return `/roles/${encodeURIComponent(roleId)}`;
}

function versionPath(roleId: string, versionNumber: number): string {
  return `${rolePath(roleId)}/versions/${versionNumber}`;
}

function evaluationsPath(roleId: string, candidateId: string): string {
  return `${rolePath(roleId)}/candidates/${encodeURIComponent(candidateId)}/evaluations`;
}

function toVersionSummary(body: VersionSummaryBody): VersionSummary {
  return {
    versionNumber: body.version_number,
    createdAt: body.created_at,
    isCurrent: body.is_current,
    evaluatedCandidateCount: body.evaluated_candidate_count,
  };
}

function toVersionCandidateRow(body: VersionCandidateRowBody): VersionCandidateRow {
  return {
    candidateId: body.candidate_id,
    evaluationId: body.evaluation_id,
    name: body.name,
    email: body.email,
    score: body.score,
    fitLabel: body.fit_label,
    estimatedYears: body.estimated_years,
    evaluatedAt: body.evaluated_at,
    newerVersion: body.newer_version,
  };
}

export async function listVersions(roleId: string): Promise<VersionList> {
  const body = await apiRequest<VersionListBody>(`${rolePath(roleId)}/versions`);
  return {
    roleTitle: body.role_title,
    currentVersion: body.current_version,
    versions: body.versions.map(toVersionSummary),
  };
}

export async function getVersion(roleId: string, versionNumber: number): Promise<VersionDetail> {
  const body = await apiRequest<VersionDetailBody>(versionPath(roleId, versionNumber));
  return {
    ...toVersionSummary(body),
    roleTitle: body.role_title,
    description: body.description,
    requiredSkills: body.required_skills,
    preferredSkills: body.preferred_skills,
    minimumYears: body.minimum_years,
    customCriteria: body.custom_criteria.map(({ name, description }) => ({ name, description })),
  };
}

// The status filter does not apply here (S6-B7), so the query never carries one.
export async function listVersionCandidates(
  roleId: string,
  versionNumber: number,
  query: ListQuery,
): Promise<VersionCandidatePage> {
  const search = listQueryToSearch(query);
  const body = await apiRequest<VersionCandidatePageBody>(
    `${versionPath(roleId, versionNumber)}/candidates${search ? `?${search}` : ""}`,
  );
  return {
    candidates: body.candidates.map(toVersionCandidateRow),
    page: body.page,
    pageCount: body.page_count,
    pageSize: body.page_size,
    matchingCount: body.matching_count,
    totalCount: body.total_count,
  };
}

export async function listCandidateEvaluations(roleId: string, candidateId: string): Promise<CandidateEvaluationSummary[]> {
  const body = await apiRequest<{ evaluations: CandidateEvaluationBody[] }>(evaluationsPath(roleId, candidateId));
  return body.evaluations.map((evaluation) => ({
    id: evaluation.id,
    evaluatedAt: evaluation.evaluated_at,
    score: evaluation.score,
    fitLabel: evaluation.fit_label,
    criteriaVersion: evaluation.criteria_version,
    isLatest: evaluation.is_latest,
  }));
}

export async function getEvaluation(roleId: string, candidateId: string, evaluationId: string): Promise<EvaluationDetail> {
  const body = await apiRequest<EvaluationDetailBody>(
    `${evaluationsPath(roleId, candidateId)}/${encodeURIComponent(evaluationId)}`,
  );
  return {
    id: body.id,
    candidateId: body.candidate_id,
    candidateName: body.candidate_name,
    score: body.score,
    fitLabel: body.fit_label,
    summary: body.summary,
    strengths: body.strengths,
    gaps: body.gaps,
    interviewFocus: body.interview_focus,
    estimatedYears: body.estimated_years,
    criteriaVersion: body.criteria_version,
    evaluatedAt: body.evaluated_at,
    textTruncated: body.text_truncated,
    criteriaOutdated: body.criteria_outdated,
    isLatest: body.is_latest,
  };
}
