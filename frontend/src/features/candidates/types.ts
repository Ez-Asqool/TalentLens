import type { Evaluation } from "@/components/EvaluationResult";
import type { FitLabelCode } from "@/components/FitLabel";
import type { CandidateStatus, SortOrder } from "@/lib/listQuery";

// The candidates API (Spec 4), in the app's naming. api.ts maps the backend's snake_case fields.

// The status and the sort codes are shared with the list address (lib/listQuery.ts).
export type { CandidateStatus, SortOrder };

// The fit label code of the latest score (Spec 5), shown by the shared FitLabel.
export type FitLabel = FitLabelCode;

// One list row (S4-B2). Score, fit label, and years are null unless the status is `evaluated`;
// years can also be null for an evaluated candidate whose experience was not estimated (S4-E17).
export type CandidateRow = {
  id: string;
  name: string;
  email: string;
  appliedAt: string;
  status: CandidateStatus;
  score: number | null;
  fitLabel: FitLabel | null;
  estimatedYears: number | null;
};

export type CandidatePage = {
  candidates: CandidateRow[];
  // The page shown: the backend gives the last page when the asked one is beyond it (S4-E16).
  page: number;
  pageCount: number;
  pageSize: number;
  // Candidates matching the filters (S4-B13).
  matchingCount: number;
  // Every candidate of the role: the Spec 2 counter (S4-B3).
  totalCount: number;
};

// What the list needs of its role: the title for the header, and the link and the switch for
// the empty state (S4-E1).
export type RoleContext = {
  id: string;
  title: string;
  publicToken: string;
  acceptingApplications: boolean;
};

// The details page (S4-B4).
export type CandidateDetail = {
  id: string;
  roleTitle: string;
  name: string;
  email: string;
  appliedAt: string;
  status: CandidateStatus;
  consentAt: string;
  // Shown exactly as stored (it is a date string such as "2026-10-21", not a number).
  consentTextVersion: string;
  cvText: string;
  // Built by the backend from the candidate's name ("CV - Jane Doe.pdf"), never the upload's name.
  cvFileName: string;
  // Spec 5 (S5-B16). The latest evaluation, also while a re-evaluation runs (S5-B12).
  evaluation: Evaluation | null;
  // `processing` with an earlier result (S5-B12).
  reEvaluationRunning: boolean;
  // MAX_EVALUATIONS_PER_CANDIDATE evaluations are stored (S5-B14).
  evaluationLimitReached: boolean;
  // Kept until the next successful evaluation (S5-B8). The reason is a code
  // ("ai_unavailable", "invalid_result", "timed_out"); the panel shows its text.
  lastFailure: { reason: string; failedAt: string } | null;
};

// "view" opens the PDF in the browser; "download" saves it (S4-B23, D-53).
export type CvLinkPurpose = "view" | "download";

export type CvLink = {
  url: string;
  expiresAt: string;
};
