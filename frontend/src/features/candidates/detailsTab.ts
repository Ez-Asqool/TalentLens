// The four tabs of the candidate details page and their values in the address (S4-B30, D-63).

export type DetailsTab = "evaluation" | "cv" | "evaluations" | "candidate";

export const DETAILS_TABS: readonly { key: DetailsTab; label: string }[] = [
  { key: "evaluation", label: "Evaluation" },
  { key: "cv", label: "CV" },
  { key: "evaluations", label: "Evaluations" },
  { key: "candidate", label: "Candidate" },
];

// A missing or unknown `?tab=` opens Evaluation; the address is not rewritten for it
// (architecture.md section 10, "URL as state").
export function parseDetailsTab(value: string | null): DetailsTab {
  return DETAILS_TABS.find((tab) => tab.key === value)?.key ?? "evaluation";
}

// The address search with the chosen tab, keeping the list's filters, sort, and page (S4-B34).
export function searchWithTab(search: string, tab: DetailsTab): string {
  const params = new URLSearchParams(search);
  params.set("tab", tab);
  return params.toString();
}
