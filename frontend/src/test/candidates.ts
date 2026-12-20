import type { Evaluation } from "@/components/EvaluationCards";
import type { CandidateDetail, CandidatePage, CandidateRow, RoleContext } from "@/features/candidates/types";

// Sample data of the candidate screens (invented, like the design's sample data).

export function roleContext(changes: Partial<RoleContext> = {}): RoleContext {
  return {
    id: "role-1",
    title: "Senior Backend Engineer",
    publicToken: "k7Q2mX9pR4",
    acceptingApplications: true,
    ...changes,
  };
}

export function candidateRow(changes: Partial<CandidateRow> = {}): CandidateRow {
  return {
    id: "cand-1",
    name: "Mei Tanaka",
    email: "mei.tanaka@example.com",
    appliedAt: "2026-10-20T11:32:00Z",
    status: "evaluated",
    score: 86,
    fitLabel: "strong",
    estimatedYears: 10,
    ...changes,
  };
}

export function processingRow(changes: Partial<CandidateRow> = {}): CandidateRow {
  return candidateRow({ id: "cand-p", name: "Jonah Whitfield", status: "processing", score: null, fitLabel: null, estimatedYears: null, ...changes });
}

export function candidatePage(rows: CandidateRow[], changes: Partial<CandidatePage> = {}): CandidatePage {
  return {
    candidates: rows,
    page: 1,
    pageCount: 1,
    pageSize: 10,
    matchingCount: rows.length,
    totalCount: rows.length,
    ...changes,
  };
}

export function candidateDetail(changes: Partial<CandidateDetail> = {}): CandidateDetail {
  return {
    id: "cand-1",
    roleTitle: "Senior Backend Engineer",
    name: "Mei Tanaka",
    email: "mei.tanaka@example.com",
    appliedAt: "2026-10-20T11:32:00Z",
    status: "evaluated",
    consentAt: "2026-10-20T11:32:00Z",
    consentTextVersion: "2026-10-21",
    cvText: "Mei Tanaka\nBackend engineer\n\nSKILLS\nGo, PostgreSQL",
    cvFileName: "CV - Mei Tanaka.pdf",
    evaluation: evaluation(),
    reEvaluationRunning: false,
    evaluationLimitReached: false,
    lastFailure: null,
    ...changes,
  };
}

export function evaluation(changes: Partial<Evaluation> = {}): Evaluation {
  return {
    score: 86,
    fitLabel: "strong",
    summary: "Experienced backend engineer with ten years in Go and PostgreSQL.",
    strengths: ["Ten years of backend work in Go.", "Led a rewrite of a dispatch API.", "Designed a Kafka pipeline.", "Deep PostgreSQL experience."],
    gaps: ["No direct evidence of AWS.", "Mentoring appears only through on-call."],
    interviewFocus: ["Walk through the dispatch API rewrite.", "Experience with AWS.", "Helping other engineers grow."],
    estimatedYears: 10,
    criteriaVersion: 3,
    evaluatedAt: "2026-10-21T07:41:00Z",
    textTruncated: false,
    criteriaOutdated: false,
    ...changes,
  };
}

// Makes useScreenLayout see a screen of this width (jsdom has no matchMedia). Calling it again
// while a page is shown changes the width, as rotating a tablet or resizing a window would.
const screenListeners = new Set<() => void>();
let screenWidth = Number.POSITIVE_INFINITY;

export function setScreenWidth(width: number): void {
  screenWidth = width;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => {
      const maxWidth = Number(/max-width:\s*(\d+)px/.exec(query)?.[1] ?? Number.POSITIVE_INFINITY);
      return {
        matches: screenWidth <= maxWidth,
        media: query,
        addEventListener: (_type: string, listener: () => void) => screenListeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) => screenListeners.delete(listener),
      };
    },
  });
  screenListeners.forEach((listener) => listener());
}

export function resetScreenWidth(): void {
  screenListeners.clear();
  screenWidth = Number.POSITIVE_INFINITY;
  Reflect.deleteProperty(window, "matchMedia");
}
