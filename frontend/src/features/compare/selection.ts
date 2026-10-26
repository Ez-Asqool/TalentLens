import { MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import type { SelectedCandidate } from "./types";

// The selection rules of Spec 7 (S7-B2 to S7-B4). Pure functions, so the rules are tested apart
// from the screen.

export type Selection = {
  // The version the selection belongs to, as in the address: another version starts with none
  // (S7-B4, S7-AC5).
  versionKey: string;
  // In the order the boxes were ticked, which is the order of the columns (S7-B6).
  items: SelectedCandidate[];
  // A tick beyond MAX_COMPARE_CANDIDATES was blocked; shown until the selection changes (S7-B3).
  isLimitShown: boolean;
};

export function emptySelection(versionKey: string): Selection {
  return { versionKey, items: [], isLimitShown: false };
}

export function isSelected(selection: Selection, candidateId: string): boolean {
  return selection.items.some((item) => item.candidateId === candidateId);
}

// Unticks a selected candidate, or adds one at the end. A tick beyond the limit leaves the items
// as they are: the box does not change, and the limit message is shown (S7-B3, S7-AC3).
export function toggleCandidate(selection: Selection, candidate: SelectedCandidate): Selection {
  if (isSelected(selection, candidate.candidateId)) {
    const items = selection.items.filter((item) => item.candidateId !== candidate.candidateId);
    return { ...selection, items, isLimitShown: false };
  }
  if (selection.items.length >= MAX_COMPARE_CANDIDATES) return { ...selection, isLimitShown: true };
  return { ...selection, items: [...selection.items, candidate], isLimitShown: false };
}

// Candidates that are no longer available leave the selection (S7-B10).
export function removeCandidates(selection: Selection, candidateIds: string[]): Selection {
  const items = selection.items.filter((item) => !candidateIds.includes(item.candidateId));
  return { ...selection, items, isLimitShown: false };
}

export function canCompare(count: number): boolean {
  return count >= MIN_COMPARE_CANDIDATES && count <= MAX_COMPARE_CANDIDATES;
}

// Selected candidates missing from the rows on screen, whatever the reason: a filter hides them or
// they are on another page. They stay selected and counted (S7-B4, S7-E2).
export function notShownCount(selection: Selection, shownIds: ReadonlySet<string>): number {
  return selection.items.filter((item) => !shownIds.has(item.candidateId)).length;
}
