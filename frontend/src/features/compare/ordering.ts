import type { ComparisonColumn } from "./types";

// One card of the comparison in display order (S7-B21).
export type RankedColumn = {
  column: ComparisonColumn;
  // 1 for the first card; equal scores still get their own rank, in selection order.
  rank: number;
  isTopMatch: boolean;
};

// Orders the columns by score, highest first, for display only: the request and the answer keep
// the selection order (S7-B17), and the sort is stable, so equal scores keep it. Every column with
// the highest score is a top match, except when every score is the same (S7-B21, D-78).
export function rankByScore(columns: ComparisonColumn[]): RankedColumn[] {
  const ordered = [...columns].sort((first, second) => second.score - first.score);
  const highest = ordered[0]?.score;
  const isEveryScoreEqual = ordered.every((column) => column.score === highest);
  return ordered.map((column, index) => ({
    column,
    rank: index + 1,
    isTopMatch: !isEveryScoreEqual && column.score === highest,
  }));
}
