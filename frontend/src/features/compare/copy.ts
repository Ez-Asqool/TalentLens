import { MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import { yearsText } from "@/lib/countText";

// The copy of Spec 7: the selection texts of docs/design/Version Details.dc.html and the dialog
// texts of docs/design/Comparison Dialog.dc.html. Every number comes from the constants, never
// typed in.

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

// The order of the cards, said in the subtitle, the caption, the announcement, and the strip
// (S7-B21, D-78).
export const SCORE_ORDER_TEXT = "Highest score first";
export const STRIP_LABEL = "Candidates by score, highest first";
export const TOP_MATCH = "Top match";
export const NO_STRENGTHS = "No strengths identified";
export const NO_SUMMARY = "No summary";
export const NO_INTERVIEW_FOCUS = "No interview focus areas";
export const SHOW_FEWER = "Show fewer";

export function comparisonCaption(count: number, versionNumber: number): string {
  return `Evaluations of ${count} candidates with criteria version ${versionNumber}, ordered by score, highest first`;
}

type NamedCandidate = { name: string; email: string };

// A candidate's name for screen readers: the card, its Details button, and its strip item. The
// email is added when another compared candidate has the same name (S7-E7).
export function candidateLabel(candidate: NamedCandidate, candidates: NamedCandidate[]): string {
  const isNameShared = candidates.filter((other) => other.name === candidate.name).length > 1;
  return isNameShared ? `${candidate.name} (${candidate.email})` : candidate.name;
}

// A card's description for screen readers (S7-B21).
export function rankText(rank: number, count: number, isTopMatch: boolean): string {
  return `Rank ${rank} of ${count}${isTopMatch ? ", top match" : ""}`;
}

// A strip item's name (S7-B23): the ring's own name after the candidate's.
export function stripItemLabel(name: string, ringName: string, isTopMatch: boolean): string {
  return `${name}: ${ringName}${isTopMatch ? ", top match" : ""}`;
}

export function showAllText(count: number): string {
  return `Show all ${count}`;
}

export function detailsButtonText(isOpen: boolean): string {
  return isOpen ? "Hide details" : "Show details";
}

// The button's name keeps its visible words and adds the candidate (S7-B22).
export function detailsButtonLabel(isOpen: boolean, name: string): string {
  return `${detailsButtonText(isOpen)} for ${name}`;
}

// The Experience row (S7-B22, S7-AC25): the estimate against the version's minimum. "noMinimum"
// has no icon; the other states each have their own.
export type ExperienceStatus = "met" | "notMet" | "notEstimated" | "noMinimum";

export type ExperienceText = {
  status: ExperienceStatus;
  // "8 yrs" or "Not estimated".
  value: string;
  // ", min 5" or " · no minimum", shown muted after the value.
  minimum: string;
  // The whole row for screen readers; the visible parts are hidden from them.
  spoken: string;
};

function experienceStatus(years: number | null, minimumYears: number | null): ExperienceStatus {
  if (minimumYears === null) return "noMinimum";
  if (years === null) return "notEstimated";
  return years >= minimumYears ? "met" : "notMet";
}

function spokenExperience(years: number | null, minimumYears: number | null, status: ExperienceStatus): string {
  const estimate = years === null ? "not estimated" : `${yearsText(years)}, AI estimate`;
  if (minimumYears === null) return `Experience: ${estimate}, no minimum`;
  const minimum = `role minimum ${yearsText(minimumYears)}`;
  if (status === "notEstimated") return `Experience: ${estimate}, ${minimum}`;
  return `Experience: ${estimate}, ${minimum}, ${status === "met" ? "meets the minimum" : "below the minimum"}`;
}

export function experienceText(years: number | null, minimumYears: number | null): ExperienceText {
  const status = experienceStatus(years, minimumYears);
  return {
    status,
    value: years === null ? NOT_ESTIMATED : `${years} yrs`,
    minimum: minimumYears === null ? " · no minimum" : `, min ${minimumYears}`,
    spoken: spokenExperience(years, minimumYears, status),
  };
}

// The visible name of a score strip item (S7-B20): the first name; when two selected candidates
// share it, "First L." with the last name's initial; when that is still shared, the part of the
// email before "@" as well.

function words(name: string): string[] {
  return name.trim().split(/\s+/).filter((word) => word !== "");
}

function firstName(name: string): string {
  return words(name)[0] ?? "";
}

function withLastInitial(name: string): string {
  const parts = words(name);
  const initial = parts.length > 1 ? (/\p{L}/u.exec(parts[parts.length - 1])?.[0] ?? "") : "";
  return initial === "" ? firstName(name) : `${firstName(name)} ${initial.toUpperCase()}.`;
}

export function stripNames(candidates: NamedCandidate[]): string[] {
  const shortNames = candidates.map((candidate) => {
    const first = firstName(candidate.name);
    const isShared = candidates.filter((other) => firstName(other.name) === first).length > 1;
    return isShared ? withLastInitial(candidate.name) : first;
  });
  return candidates.map((candidate, index) => {
    const isStillShared = shortNames.filter((name) => name === shortNames[index]).length > 1;
    return isStillShared ? `${shortNames[index]} · ${candidate.email.split("@")[0]}` : shortNames[index];
  });
}

export function loadedAnnouncement(count: number): string {
  return `Comparison of ${count} candidates loaded, highest score first.`;
}
