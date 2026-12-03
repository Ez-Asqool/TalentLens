import { formatDate, formatTime } from "@/lib/dates";
import type { SortOrder } from "@/lib/listQuery";

// Screen words of History (design copy, docs/design/History Versions.dc.html and Version
// Details.dc.html).

export const SORT_WORDS: Record<SortOrder, string> = {
  newest: "Newest evaluation first",
  score_desc: "Highest score first",
  score_asc: "Lowest score first",
};

export function versionsText(count: number): string {
  return count === 1 ? "1 version" : `${count} versions`;
}

export function evaluatedCountText(count: number): string {
  return count === 1 ? "1 candidate evaluated" : `${count} candidates evaluated`;
}

export function evaluationsText(count: number): string {
  return count === 1 ? "1 evaluation" : `${count} evaluations`;
}

export function versionTitle(versionNumber: number): string {
  return `Version ${versionNumber}`;
}

// "23 Oct 2026 at 09:12", in the viewer's time zone (NFR-2).
export function dateAtTime(isoTimestamp: string): string {
  return `${formatDate(isoTimestamp)} at ${formatTime(isoTimestamp)}`;
}
