import type { Evaluation } from "@/components/EvaluationResult";
import { apiRequest } from "@/lib/api/request";
import { listQueryToSearch, type ListQuery } from "@/lib/listQuery";
import type {
  CandidateDetail,
  CandidatePage,
  CandidateRow,
  CandidateStatus,
  CvLink,
  CvLinkPurpose,
  FitLabel,
  RoleContext,
} from "./types";

// The candidates endpoints (Spec 4, architecture.md section 4), and the one role read the list
// needs. The only place that knows the backend's field names.

type CandidateRowBody = {
  id: string;
  name: string;
  email: string;
  applied_at: string;
  status: CandidateStatus;
  score: number | null;
  fit_label: FitLabel | null;
  estimated_years: number | null;
};

type CandidatePageBody = {
  candidates: CandidateRowBody[];
  page: number;
  page_count: number;
  page_size: number;
  matching_count: number;
  total_count: number;
};

// Only the fields the list uses of GET /roles/{id} (Spec 2). The candidates feature cannot import
// the roles feature (architecture.md section 10), so it reads the endpoint itself.
type RoleBody = {
  id: string;
  title: string;
  public_token: string;
  accepting_applications: boolean;
};

type CandidateDetailBody = {
  id: string;
  role_title: string;
  name: string;
  email: string;
  applied_at: string;
  status: CandidateStatus;
  consent_at: string;
  consent_text_version: string;
  cv_text: string;
  cv_file_name: string;
  evaluation: EvaluationBody | null;
  re_evaluation_running: boolean;
  evaluation_limit_reached: boolean;
  last_failure: { reason: string; failed_at: string } | null;
};

// The latest evaluation of the details answer (Spec 5). It never has the model or the prompt
// version (S5-AC25).
type EvaluationBody = {
  score: number;
  fit_label: FitLabel;
  summary: string;
  strengths: string[];
  gaps: string[];
  interview_focus: string[];
  estimated_years: number | null;
  criteria_version: number;
  evaluated_at: string;
  text_truncated: boolean;
  criteria_outdated: boolean;
};

function toEvaluation(body: EvaluationBody): Evaluation {
  return {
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
  };
}

function toCandidateRow(body: CandidateRowBody): CandidateRow {
  return {
    id: body.id,
    name: body.name,
    email: body.email,
    appliedAt: body.applied_at,
    status: body.status,
    score: body.score,
    fitLabel: body.fit_label,
    estimatedYears: body.estimated_years,
  };
}

function candidatesPath(roleId: string): string {
  return `/roles/${encodeURIComponent(roleId)}/candidates`;
}

function candidatePath(roleId: string, candidateId: string): string {
  return `${candidatesPath(roleId)}/${encodeURIComponent(candidateId)}`;
}

export async function getRoleContext(roleId: string): Promise<RoleContext> {
  const body = await apiRequest<RoleBody>(`/roles/${encodeURIComponent(roleId)}`);
  return {
    id: body.id,
    title: body.title,
    publicToken: body.public_token,
    acceptingApplications: body.accepting_applications,
  };
}

export async function listCandidates(roleId: string, query: ListQuery): Promise<CandidatePage> {
  const search = listQueryToSearch(query);
  const body = await apiRequest<CandidatePageBody>(`${candidatesPath(roleId)}${search ? `?${search}` : ""}`);
  return {
    candidates: body.candidates.map(toCandidateRow),
    page: body.page,
    pageCount: body.page_count,
    pageSize: body.page_size,
    matchingCount: body.matching_count,
    totalCount: body.total_count,
  };
}

export async function getCandidate(roleId: string, candidateId: string): Promise<CandidateDetail> {
  const body = await apiRequest<CandidateDetailBody>(candidatePath(roleId, candidateId));
  return {
    id: body.id,
    roleTitle: body.role_title,
    name: body.name,
    email: body.email,
    appliedAt: body.applied_at,
    status: body.status,
    consentAt: body.consent_at,
    consentTextVersion: body.consent_text_version,
    cvText: body.cv_text,
    cvFileName: body.cv_file_name,
    evaluation: body.evaluation === null ? null : toEvaluation(body.evaluation),
    reEvaluationRunning: body.re_evaluation_running,
    evaluationLimitReached: body.evaluation_limit_reached,
    lastFailure:
      body.last_failure === null ? null : { reason: body.last_failure.reason, failedAt: body.last_failure.failed_at },
  };
}

// A new signed link on every call, created after the ownership check (S4-B23). Never stored.
export async function createCvLink(roleId: string, candidateId: string, purpose: CvLinkPurpose): Promise<CvLink> {
  const body = await apiRequest<{ url: string; expires_at: string }>(`${candidatePath(roleId, candidateId)}/cv-link`, {
    method: "POST",
    body: { purpose },
  });
  return { url: body.url, expiresAt: body.expires_at };
}

export async function deleteCandidate(roleId: string, candidateId: string): Promise<void> {
  await apiRequest<void>(candidatePath(roleId, candidateId), { method: "DELETE" });
}
