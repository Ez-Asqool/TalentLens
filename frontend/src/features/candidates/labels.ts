import type { CandidateStatus, SortOrder } from "./types";

// Screen words of the codes the backend sends (design copy, docs/design/Candidate List.dc.html and
// Candidate Details.dc.html).
// The fit words live with the shared FitLabel (components/FitLabel.tsx).

export const STATUS_WORDS: Record<CandidateStatus, string> = {
  processing: "Processing",
  evaluated: "Evaluated",
  failed: "Failed",
};

export const SORT_WORDS: Record<SortOrder, string> = {
  newest: "Newest first",
  score_desc: "Highest score first",
  score_asc: "Lowest score first",
};
