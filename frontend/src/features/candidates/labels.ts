import type { CandidateStatus, FitLabel, SortOrder } from "./types";

// Screen words of the codes the backend sends (design copy, docs/design/Candidates Screens.dc.html).

export const STATUS_WORDS: Record<CandidateStatus, string> = {
  processing: "Processing",
  evaluated: "Evaluated",
  failed: "Failed",
};

export const FIT_WORDS: Record<FitLabel, string> = {
  strong: "Strong match",
  possible: "Possible match",
  weak: "Weak match",
};

export const SORT_WORDS: Record<SortOrder, string> = {
  newest: "Newest first",
  score_desc: "Highest score first",
  score_asc: "Lowest score first",
};

export function candidatesText(count: number): string {
  return count === 1 ? "1 candidate" : `${count} candidates`;
}

export function yearsText(years: number): string {
  return years === 1 ? "1 year" : `${years} years`;
}
