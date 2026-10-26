import type { ReactNode } from "react";
import type { Criteria } from "@/components/CriteriaList";
import type { Evaluation } from "@/components/EvaluationResult";
import type { FitLabelCode } from "@/components/FitLabel";

// The History API (Spec 6), in the app's naming. api.ts maps the backend's snake_case fields and
// copies only the fields named here, so nothing else (never a model or a prompt version, S5-AC25)
// can reach a screen.

// One row of the versions list (S6-B1).
export type VersionSummary = {
  versionNumber: number;
  createdAt: string;
  isCurrent: boolean;
  // Different candidates with at least one stored evaluation made with it.
  evaluatedCandidateCount: number;
};

export type VersionList = {
  roleTitle: string;
  currentVersion: number;
  // Newest first, every version (S6-E13).
  versions: VersionSummary[];
};

// One version exactly as saved (S6-B2, S6-B3); the role title is context only.
export type VersionDetail = Criteria & {
  roleTitle: string;
  versionNumber: number;
  createdAt: string;
  isCurrent: boolean;
  evaluatedCandidateCount: number;
  description: string;
};

// The candidate's latest evaluation made with this version (S6-B5).
export type VersionCandidateRow = {
  candidateId: string;
  evaluationId: string;
  name: string;
  email: string;
  score: number;
  fitLabel: FitLabelCode;
  estimatedYears: number | null;
  evaluatedAt: string;
  // The version of the candidate's overall latest evaluation when it is newer (S6-B6).
  newerVersion: number | null;
};

export type VersionCandidatePage = {
  candidates: VersionCandidateRow[];
  // The page shown: the last page when the asked one is beyond it (S6-E10).
  page: number;
  pageCount: number;
  pageSize: number;
  matchingCount: number;
  // Every candidate evaluated with this version.
  totalCount: number;
};

// One row of the candidate's Evaluations section (S6-B11).
export type CandidateEvaluationSummary = {
  id: string;
  evaluatedAt: string;
  score: number;
  fitLabel: FitLabelCode;
  criteriaVersion: number;
  isLatest: boolean;
};

// The evaluation page (S6-B12, S6-B13).
export type EvaluationDetail = Evaluation & {
  id: string;
  candidateId: string;
  candidateName: string;
  isLatest: boolean;
};

// What the version page gives the comparison of Spec 7, which the route puts beside it (a feature
// never imports another one, architecture.md section 10).
export type VersionSelection = {
  // The ticked candidates; the route keeps them, so they survive page, filter, and sort changes.
  selectedIds: ReadonlySet<string>;
  onToggle: (row: VersionCandidateRow) => void;
  // The selection bar, shown above the rows whenever the version has candidates.
  render: (context: VersionSelectionContext) => ReactNode;
};

export type VersionSelectionContext = {
  version: VersionDetail;
  // The candidates in the rows on screen.
  shownIds: ReadonlySet<string>;
  // Every candidate evaluated with the version.
  versionCandidateCount: number;
  // Reads the list again with the rows kept on screen.
  refreshList: () => void;
  // The role or the version is gone: the page shows Not found.
  markVersionMissing: () => void;
};
