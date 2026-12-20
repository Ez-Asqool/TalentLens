import type {
  CandidateEvaluationSummary,
  EvaluationDetail,
  VersionCandidatePage,
  VersionCandidateRow,
  VersionDetail,
  VersionList,
  VersionSummary,
} from "@/features/history/types";

// Sample data of the History screens (invented, like the design's sample data: Senior Backend
// Engineer, criteria versions 1 to 4).

export function versionSummary(changes: Partial<VersionSummary> = {}): VersionSummary {
  return {
    versionNumber: 2,
    createdAt: "2026-10-10T15:04:00Z",
    isCurrent: false,
    evaluatedCandidateCount: 6,
    ...changes,
  };
}

export function versionList(versions: VersionSummary[] = fourVersions()): VersionList {
  return {
    roleTitle: "Senior Backend Engineer",
    currentVersion: versions[0]?.versionNumber ?? 1,
    versions,
  };
}

export function fourVersions(): VersionSummary[] {
  return [
    versionSummary({ versionNumber: 4, createdAt: "2026-10-23T09:12:00Z", isCurrent: true, evaluatedCandidateCount: 4 }),
    versionSummary({ versionNumber: 3, createdAt: "2026-10-18T14:30:00Z", evaluatedCandidateCount: 4 }),
    versionSummary({ versionNumber: 2, createdAt: "2026-10-10T15:04:00Z", evaluatedCandidateCount: 6 }),
    versionSummary({ versionNumber: 1, createdAt: "2026-10-02T10:20:00Z", evaluatedCandidateCount: 1 }),
  ];
}

export function versionDetail(changes: Partial<VersionDetail> = {}): VersionDetail {
  return {
    roleTitle: "Senior Backend Engineer",
    versionNumber: 2,
    createdAt: "2026-10-10T15:04:00Z",
    isCurrent: false,
    evaluatedCandidateCount: 6,
    description: "We’re looking for a senior backend engineer.\n\nYou’ll join a team of six engineers.",
    requiredSkills: ["Go", "PostgreSQL", "Distributed systems"],
    preferredSkills: ["gRPC", "Terraform"],
    minimumYears: 5,
    customCriteria: [
      { name: "Production ownership", description: "Has run a service in production, including on-call." },
    ],
    ...changes,
  };
}

export function versionCandidateRow(changes: Partial<VersionCandidateRow> = {}): VersionCandidateRow {
  return {
    candidateId: "cand-1",
    evaluationId: "eval-1",
    name: "Tomás Herrera",
    email: "tomas.herrera@example.com",
    score: 74,
    fitLabel: "possible",
    estimatedYears: 7,
    evaluatedAt: "2026-10-16T09:20:00Z",
    newerVersion: null,
    ...changes,
  };
}

export function versionCandidatePage(
  rows: VersionCandidateRow[],
  changes: Partial<VersionCandidatePage> = {},
): VersionCandidatePage {
  return {
    candidates: rows,
    page: 1,
    pageCount: 1,
    pageSize: 10,
    matchingCount: rows.length,
    totalCount: rows.length,
    ...changes,
  };
}

export function candidateEvaluation(changes: Partial<CandidateEvaluationSummary> = {}): CandidateEvaluationSummary {
  return {
    id: "eval-1",
    evaluatedAt: "2026-10-24T09:41:00Z",
    score: 86,
    fitLabel: "strong",
    criteriaVersion: 4,
    isLatest: true,
    ...changes,
  };
}

export function evaluationDetail(changes: Partial<EvaluationDetail> = {}): EvaluationDetail {
  return {
    id: "eval-1",
    candidateId: "cand-1",
    candidateName: "Priya Raman",
    score: 72,
    fitLabel: "possible",
    summary: "Backend engineer with six years in Python and Go.",
    strengths: ["Six years of backend work.", "On-call for a payments service."],
    gaps: ["Kubernetes appears only as used."],
    interviewFocus: ["How she would design an API that other teams depend on."],
    estimatedYears: 6,
    criteriaVersion: 4,
    evaluatedAt: "2026-10-24T10:05:00Z",
    textTruncated: false,
    criteriaOutdated: false,
    isLatest: true,
    ...changes,
  };
}
