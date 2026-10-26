import { describe, expect, it } from "vitest";
import { MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import { selectedCandidate, selectedCandidates } from "@/test/compare";
import {
  canCompare,
  emptySelection,
  isSelected,
  notShownCount,
  removeCandidates,
  toggleCandidate,
  type Selection,
} from "./selection";

function selectionOf(count: number): Selection {
  return selectedCandidates(count).reduce(toggleCandidate, emptySelection("2"));
}

describe("selection rules (S7-B2 to S7-B4)", () => {
  it("keeps the candidates in the order they were ticked (S7-B6)", () => {
    const [first, second, third] = [selectedCandidate(2), selectedCandidate(0), selectedCandidate(1)];
    const selection = [first, second, third].reduce(toggleCandidate, emptySelection("2"));

    expect(selection.items.map((item) => item.candidateId)).toEqual([first, second, third].map((item) => item.candidateId));
  });

  it("keeps the name and email of each ticked row", () => {
    const candidate = selectedCandidate(0);
    expect(toggleCandidate(emptySelection("2"), candidate).items).toEqual([candidate]);
  });

  it("unticks a selected candidate and keeps the others in order", () => {
    const selection = selectionOf(MIN_COMPARE_CANDIDATES + 1);
    const removed = selection.items[1];

    const next = toggleCandidate(selection, removed);

    expect(isSelected(next, removed.candidateId)).toBe(false);
    expect(next.items).toEqual(selection.items.filter((item) => item !== removed));
  });

  it("blocks a tick beyond MAX_COMPARE_CANDIDATES and shows the limit (S7-B3, S7-AC3)", () => {
    const full = selectionOf(MAX_COMPARE_CANDIDATES);
    expect(full.isLimitShown).toBe(false);

    const blocked = toggleCandidate(full, selectedCandidate(MAX_COMPARE_CANDIDATES));

    expect(blocked.items).toEqual(full.items);
    expect(blocked.isLimitShown).toBe(true);
  });

  it("hides the limit message when the selection changes", () => {
    const blocked = toggleCandidate(selectionOf(MAX_COMPARE_CANDIDATES), selectedCandidate(MAX_COMPARE_CANDIDATES));

    const unticked = toggleCandidate(blocked, blocked.items[0]);

    expect(unticked.isLimitShown).toBe(false);
    expect(unticked.items).toHaveLength(MAX_COMPARE_CANDIDATES - 1);
  });

  it("allows Compare only from MIN_COMPARE_CANDIDATES to MAX_COMPARE_CANDIDATES (S7-AC2)", () => {
    expect(canCompare(0)).toBe(false);
    expect(canCompare(MIN_COMPARE_CANDIDATES - 1)).toBe(false);
    for (let count = MIN_COMPARE_CANDIDATES; count <= MAX_COMPARE_CANDIDATES; count += 1) {
      expect(canCompare(count)).toBe(true);
    }
    expect(canCompare(MAX_COMPARE_CANDIDATES + 1)).toBe(false);
  });

  it("counts selected candidates missing from the rows on screen (S7-B4, S7-E2)", () => {
    const selection = selectionOf(MIN_COMPARE_CANDIDATES + 1);
    const onScreen = new Set([selection.items[0].candidateId, "someone-else"]);

    expect(notShownCount(selection, onScreen)).toBe(selection.items.length - 1);
    expect(notShownCount(selection, new Set())).toBe(selection.items.length);
  });

  it("removes candidates that are no longer available, keeping the order of the rest (S7-B10)", () => {
    const selection = selectionOf(MAX_COMPARE_CANDIDATES);
    const gone = [selection.items[0].candidateId, selection.items[2].candidateId];

    const next = removeCandidates(selection, gone);

    expect(next.items.map((item) => item.candidateId)).toEqual(
      selection.items.map((item) => item.candidateId).filter((id) => !gone.includes(id)),
    );
  });

  it("starts empty for a version", () => {
    expect(emptySelection("3")).toEqual({ versionKey: "3", items: [], isLimitShown: false });
  });
});
