import { FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE, MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import type { FitLabelCode } from "./FitLabel";

// One stored evaluation as the screens show it (Spec 5 Output table). It has no model and no
// prompt version: the backend never sends them (S5-AC25). The old result component that lived
// here was replaced by components/EvaluationCards; moving this type there is on the Day 22 list.
export type Evaluation = {
  score: number;
  // Derived by the backend from the score (D-22).
  fitLabel: FitLabelCode;
  summary: string;
  strengths: string[];
  gaps: string[];
  interviewFocus: string[];
  // Null when the AI could not estimate it (S4-E17).
  estimatedYears: number | null;
  criteriaVersion: number;
  evaluatedAt: string;
  textTruncated: boolean;
  criteriaOutdated: boolean;
};

// The marks of the retired score bar: both ends and the two fit thresholds. Kept only for its
// existing test until the Day 22 cleanup; the ring has no ticks (S5-B25).
export const SCORE_TICKS = [MIN_SCORE, FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE, MAX_SCORE];
