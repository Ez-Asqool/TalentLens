import type { FitLabelCode } from "@/components/FitLabel";

// The comparison API (Spec 7), in the app's naming. api.ts maps the backend's snake_case fields and
// copies only the fields named here, so nothing else (never a model or a prompt version, S5-AC25)
// can reach the popup.

// One candidate's latest evaluation made with the version (S7-B6, S7-E3).
export type ComparisonColumn = {
  candidateId: string;
  evaluationId: string;
  name: string;
  email: string;
  score: number;
  fitLabel: FitLabelCode;
  // An AI estimate; null when it could not be determined (S7-E10).
  estimatedYears: number | null;
  evaluatedAt: string;
  summary: string;
  strengths: string[];
  // Empty when the AI found no gap (S7-E9).
  gaps: string[];
  interviewFocus: string[];
  // The version of the candidate's overall latest evaluation when it is newer (S7-B7).
  newerVersion: number | null;
};

// "tooFewLeft": fewer than MIN_COMPARE_CANDIDATES remain after the removals (S7-B10).
export type ComparisonStatus = "ready" | "tooFewLeft";

export type Comparison = {
  roleTitle: string;
  versionNumber: number;
  status: ComparisonStatus;
  // In the order the candidates were named, the selection order; the popup orders them by score
  // for display (S7-B17, S7-B21). Empty when too few are left.
  columns: ComparisonColumn[];
  // The ids that are none of the user's candidates any more, in selection order (S7-B10).
  removedCandidateIds: string[];
};

// A ticked row as the selection keeps it: the name and email name a removed candidate later.
export type SelectedCandidate = {
  candidateId: string;
  name: string;
  email: string;
};
