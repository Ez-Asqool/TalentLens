import type { Comparison, ComparisonColumn, SelectedCandidate } from "@/features/compare/types";

// Sample data of the comparison (invented, like the design's sample: Senior Backend Engineer,
// Version 2).

const NAMES = ["Tomás Herrera", "Kwame Mensah", "Hannah Becker", "Amélie Durand", "Daniel Okafor", "Ruth Abernathy"];

// The n-th sample candidate as the selection keeps it.
export function selectedCandidate(index: number): SelectedCandidate {
  const name = NAMES[index % NAMES.length];
  return {
    candidateId: `c-${index + 1}`,
    name,
    email: `${name.split(" ")[0].toLowerCase()}.${index + 1}@example.com`,
  };
}

export function selectedCandidates(count: number): SelectedCandidate[] {
  return Array.from({ length: count }, (_, index) => selectedCandidate(index));
}

export function comparisonColumn(candidate: SelectedCandidate, changes: Partial<ComparisonColumn> = {}): ComparisonColumn {
  return {
    candidateId: candidate.candidateId,
    evaluationId: `e-${candidate.candidateId}`,
    name: candidate.name,
    email: candidate.email,
    score: 74,
    fitLabel: "possible",
    estimatedYears: 7,
    evaluatedAt: "2026-10-16T09:20:00Z",
    summary: `Summary of ${candidate.name}.`,
    strengths: [`Strength of ${candidate.name}.`],
    gaps: [`Gap of ${candidate.name}.`],
    interviewFocus: [`Focus for ${candidate.name}.`],
    newerVersion: null,
    ...changes,
  };
}

export function comparison(columns: ComparisonColumn[], changes: Partial<Comparison> = {}): Comparison {
  return {
    roleTitle: "Senior Backend Engineer",
    versionNumber: 2,
    status: "ready",
    columns,
    removedCandidateIds: [],
    ...changes,
  };
}
