import { describe, expect, it } from "vitest";
import { comparisonColumn, selectedCandidates } from "@/test/compare";
import { rankByScore } from "./ordering";

// Columns with these scores, in selection order.
function columnsWithScores(scores: number[]) {
  return selectedCandidates(scores.length).map((candidate, index) => comparisonColumn(candidate, { score: scores[index] }));
}

function summary(scores: number[]) {
  return rankByScore(columnsWithScores(scores)).map(({ column, rank, isTopMatch }) => ({
    id: column.candidateId,
    score: column.score,
    rank,
    isTopMatch,
  }));
}

describe("rankByScore (S7-B21)", () => {
  it("orders 62, 81, 81, 40 as 81, 81, 62, 40, the two 81s in selection order and both top matches (S7-AC24)", () => {
    expect(summary([62, 81, 81, 40])).toEqual([
      { id: "c-2", score: 81, rank: 1, isTopMatch: true },
      { id: "c-3", score: 81, rank: 2, isTopMatch: true },
      { id: "c-1", score: 62, rank: 3, isTopMatch: false },
      { id: "c-4", score: 40, rank: 4, isTopMatch: false },
    ]);
  });

  it("marks one top match when one score is highest", () => {
    expect(summary([40, 90, 60]).map((card) => [card.score, card.isTopMatch])).toEqual([
      [90, true],
      [60, false],
      [40, false],
    ]);
  });

  it("marks no card when every score is the same, and keeps the selection order", () => {
    const cards = summary([70, 70, 70]);
    expect(cards.map((card) => card.id)).toEqual(["c-1", "c-2", "c-3"]);
    expect(cards.map((card) => card.rank)).toEqual([1, 2, 3]);
    expect(cards.some((card) => card.isTopMatch)).toBe(false);
  });

  it("handles a score of 0 and leaves the given columns as they were", () => {
    const columns = columnsWithScores([0, 55]);
    const ranked = rankByScore(columns);

    expect(ranked.map((card) => [card.column.score, card.isTopMatch])).toEqual([
      [55, true],
      [0, false],
    ]);
    expect(columns.map((column) => column.score)).toEqual([0, 55]);
  });

  it("returns nothing for no columns", () => {
    expect(rankByScore([])).toEqual([]);
  });
});
