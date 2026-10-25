// Counts in the design copy, shared by the candidate list (Spec 4) and History (Spec 6).

export function candidatesText(count: number): string {
  return count === 1 ? "1 candidate" : `${count} candidates`;
}

export function yearsText(years: number): string {
  return years === 1 ? "1 year" : `${years} years`;
}
