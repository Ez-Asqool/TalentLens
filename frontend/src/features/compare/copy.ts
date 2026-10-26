import { MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";

// The copy of Spec 7 (docs/design/Compare Screens.dc.html, "Copy"). Every number comes from the
// constants, never typed in.

export const SELECT_RANGE_HINT = `Select ${MIN_COMPARE_CANDIDATES} to ${MAX_COMPARE_CANDIDATES} candidates to compare.`;
export const LIMIT_MESSAGE = `You can compare up to ${MAX_COMPARE_CANDIDATES} candidates.`;
export const TOO_FEW_IN_VERSION_HINT = `At least ${MIN_COMPARE_CANDIDATES} candidates are needed to compare.`;
export const TOO_FEW_LEFT_MESSAGE = `Fewer than ${MIN_COMPARE_CANDIDATES} candidates are left, so there is nothing to compare.`;
export const AI_NOTICE = "AI-generated assessments. The decision is yours.";
export const NO_GAPS = "No gaps identified";
export const NOT_ESTIMATED = "Not estimated";

export function selectedCountText(count: number): string {
  return `${count} selected`;
}

export function notShownText(count: number): string {
  return `${count} not shown on this page`;
}

export function selectedAnnouncement(count: number): string {
  return `${count} selected.`;
}

export function criteriaVersionText(versionNumber: number): string {
  return `Criteria version ${versionNumber}`;
}

export function newerEvaluationText(versionNumber: number): string {
  return `Newer evaluation exists (version ${versionNumber})`;
}

export function removedText(name: string): string {
  return `${name} is no longer available and was removed from the comparison.`;
}

export function openEvaluationLabel(name: string, email: string): string {
  return `Open evaluation of ${name} (${email}), opens in a new tab`;
}

export function tableCaption(count: number, versionNumber: number): string {
  return `Evaluations of ${count} candidates with criteria version ${versionNumber}, in the order they were selected`;
}

export function loadedAnnouncement(count: number): string {
  return `Comparison of ${count} candidates loaded.`;
}
