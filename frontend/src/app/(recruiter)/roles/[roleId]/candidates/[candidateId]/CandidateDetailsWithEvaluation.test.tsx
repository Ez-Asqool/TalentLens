import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import type { CandidateDetail } from "@/features/candidates/types";
import { ApiError } from "@/lib/api/errors";
import { STATUS_REFRESH_INTERVAL_SECONDS } from "@/lib/constants";
import { candidateDetail, evaluation } from "@/test/candidates";
import { CandidateDetailsWithEvaluation } from "./CandidateDetailsWithEvaluation";

const navigation = vi.hoisted(() => ({ router: { push: vi.fn(), replace: vi.fn() } }));
const candidatesApi = vi.hoisted(() => ({ getCandidate: vi.fn(), createCvLink: vi.fn(), deleteCandidate: vi.fn() }));
const evaluationsApi = vi.hoisted(() => ({ reEvaluate: vi.fn() }));
const historyApi = vi.hoisted(() => ({ listCandidateEvaluations: vi.fn() }));
const browser = vi.hoisted(() => ({ openBlankTab: vi.fn(), showInTab: vi.fn(), startDownload: vi.fn(), hasPdfViewer: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/features/candidates/api", () => candidatesApi);
vi.mock("@/features/evaluations/api", () => evaluationsApi);
vi.mock("@/features/history/api", () => historyApi);
vi.mock("@/features/candidates/browserTabs", () => browser);

const INTERVAL = STATUS_REFRESH_INTERVAL_SECONDS * 1000;

// The details answers of the backend (Stage A): a first evaluation is `processing` with no
// evaluation; a re-evaluation is `processing` with the previous evaluation and
// re_evaluation_running (candidates/service.py).
const firstEvaluationRunning = candidateDetail({ status: "processing", evaluation: null });
const evaluated = candidateDetail();
const reEvaluating = candidateDetail({ status: "processing", reEvaluationRunning: true });
const reEvaluated = candidateDetail({ evaluation: evaluation({ score: 91, evaluatedAt: "2026-10-24T09:00:00Z" }) });

beforeEach(() => {
  vi.useFakeTimers();
  browser.hasPdfViewer.mockReturnValue(true);
  candidatesApi.createCvLink.mockResolvedValue({ url: "https://storage.test/view", expiresAt: "2026-10-24T10:05:00Z" });
  evaluationsApi.reEvaluate.mockResolvedValue(undefined);
  historyApi.listCandidateEvaluations.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

function answer(...candidates: CandidateDetail[]) {
  candidates.forEach((candidate) => candidatesApi.getCandidate.mockResolvedValueOnce(candidate));
  candidatesApi.getCandidate.mockResolvedValue(candidates[candidates.length - 1]);
}

async function settle(milliseconds = 0) {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

async function renderPage() {
  const view = render(
    <ToastStackProvider>
      <CandidateDetailsWithEvaluation roleId="role-1" candidateId="cand-1" />
    </ToastStackProvider>,
  );
  await settle();
  return view;
}

function panel() {
  return screen.getByRole("tabpanel", { name: "Evaluation" });
}

function openTab(name: string) {
  fireEvent.click(screen.getByRole("tab", { name }));
}

function header() {
  return screen.getByRole("heading", { level: 1 }).parentElement as HTMLElement;
}

describe("details page refresh while the evaluation runs (architecture.md section 10, S4-AC3, S4-AC4)", () => {
  it("shows the first result without a reload, then stops reading (S5-AC1 on the page)", async () => {
    answer(firstEvaluationRunning, firstEvaluationRunning, evaluated);
    await renderPage();
    expect(within(panel()).getByText("Evaluating…")).toBeTruthy();
    expect(within(header()).getByText("Processing")).toBeTruthy();

    await settle(INTERVAL);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(2);
    expect(within(panel()).getByText("Evaluating…")).toBeTruthy();

    await settle(INTERVAL);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(3);
    expect(within(panel()).getByText("86")).toBeTruthy();
    expect(within(header()).getByText("Evaluated")).toBeTruthy();

    await settle(INTERVAL * 5);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(3);
    // The CV link is not asked for again by the refresh.
    expect(candidatesApi.createCvLink).toHaveBeenCalledTimes(1);
  });

  it("keeps reading during a re-evaluation and stops when the new result arrives (S5-AC14)", async () => {
    answer(evaluated, reEvaluating, reEvaluating, reEvaluated);
    await renderPage();
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(1);

    fireEvent.click(within(panel()).getByRole("button", { name: "Re-evaluate" }));
    await settle();
    expect(evaluationsApi.reEvaluate).toHaveBeenCalledTimes(1);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(2);
    expect(within(panel()).getByText("Re-evaluation in progress")).toBeTruthy();
    expect(within(panel()).getByText("86")).toBeTruthy();
    expect(within(header()).getByText("Processing")).toBeTruthy();

    await settle(INTERVAL);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(3);
    expect(within(panel()).getByText("Re-evaluation in progress")).toBeTruthy();

    await settle(INTERVAL);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(4);
    expect(within(panel()).getByText("91")).toBeTruthy();
    expect(within(panel()).queryByText("Re-evaluation in progress")).toBeNull();
    expect(within(header()).getByText("Evaluated")).toBeTruthy();
    // The polite region is filled on the next animation frame (usePoliteAnnouncement).
    await settle(20);
    expect(panel().querySelector("[aria-live='polite']")?.textContent).toBe("Evaluation updated.");

    await settle(INTERVAL * 5);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(4);
  });

  it("also keeps reading when re_evaluation_running is true with another status", async () => {
    answer(candidateDetail({ status: "evaluated", reEvaluationRunning: true }), reEvaluated);
    await renderPage();

    await settle(INTERVAL);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(2);
    expect(within(panel()).getByText("91")).toBeTruthy();

    await settle(INTERVAL * 3);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(2);
  });

  it("does not read again for an evaluated or failed candidate", async () => {
    answer(evaluated);
    await renderPage();
    await settle(INTERVAL * 3);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(1);
  });

  it("shows a failed re-evaluation with the previous result, and stops (S5-AC15)", async () => {
    answer(reEvaluating, candidateDetail({ lastFailure: { reason: "ai_unavailable", failedAt: "2026-10-24T09:00:00Z" } }));
    await renderPage();

    await settle(INTERVAL);
    // The note (with its time), not the live region's announcement of the same failure.
    expect(within(panel()).getByText(/^Re-evaluation failed: .* · /).textContent).toContain("Re-evaluation failed: AI service unavailable");
    expect(within(panel()).queryAllByRole("alert")).toHaveLength(0);
    expect(within(panel()).getByText("86")).toBeTruthy();
    expect(within(header()).getByText("Evaluated")).toBeTruthy();

    await settle(INTERVAL * 3);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(2);
  });

  it("shows Failed in the header and the failed panel when a first evaluation fails (S5-E14)", async () => {
    answer(firstEvaluationRunning, candidateDetail({ status: "failed", evaluation: null, lastFailure: { reason: "timed_out", failedAt: "2026-10-24T09:00:00Z" } }));
    await renderPage();

    await settle(INTERVAL);
    expect(within(header()).getByText("Failed")).toBeTruthy();
    expect(within(panel()).getByRole("heading", { name: "Timed out" })).toBeTruthy();
  });

  it("keeps the page and tries again on the next interval when a read fails", async () => {
    candidatesApi.getCandidate
      .mockResolvedValueOnce(firstEvaluationRunning)
      .mockRejectedValueOnce(new ApiError("network"))
      .mockResolvedValue(evaluated);
    await renderPage();

    await settle(INTERVAL);
    expect(within(panel()).getByText("Evaluating…")).toBeTruthy();
    await settle(INTERVAL);
    expect(within(panel()).getByText("86")).toBeTruthy();
  });

  it("shows Candidate not found when the candidate was deleted meanwhile (S4-E2)", async () => {
    candidatesApi.getCandidate.mockResolvedValueOnce(firstEvaluationRunning).mockRejectedValue(new ApiError("not_found"));
    await renderPage();

    await settle(INTERVAL);
    expect(screen.getByRole("heading", { level: 1, name: "Candidate not found" })).toBeTruthy();
    await settle(INTERVAL * 3);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(2);
  });

  it("stops the timer when the page closes", async () => {
    answer(firstEvaluationRunning);
    const view = await renderPage();
    view.unmount();

    await settle(INTERVAL * 3);
    expect(candidatesApi.getCandidate).toHaveBeenCalledTimes(1);
  });

  it("shows Candidate not found when Re-evaluate finds the candidate gone (S5-AC26)", async () => {
    answer(evaluated);
    evaluationsApi.reEvaluate.mockRejectedValueOnce(new ApiError("not_found"));
    await renderPage();

    fireEvent.click(within(panel()).getByRole("button", { name: "Re-evaluate" }));
    await settle();
    expect(screen.getByRole("heading", { level: 1, name: "Candidate not found" })).toBeTruthy();
  });

  it("shows the limit after a limit answer to Re-evaluate (S5-AC18)", async () => {
    answer(evaluated, candidateDetail({ evaluationLimitReached: true }));
    evaluationsApi.reEvaluate.mockRejectedValueOnce(new ApiError("unexpected", [], "evaluation_limit_reached"));
    await renderPage();

    fireEvent.click(within(panel()).getByRole("button", { name: "Re-evaluate" }));
    await settle();
    expect(within(panel()).getByRole("button", { name: "Re-evaluate" }).getAttribute("aria-disabled")).toBe("true");
    expect(within(panel()).getByText(/has reached the limit of/)).toBeTruthy();
  });

  it("opens on the Evaluation tab with the panel; the CV viewer is not shown there (D-63)", async () => {
    answer(evaluated);
    await renderPage();
    expect(within(panel()).getByText("86")).toBeTruthy();
    expect(screen.queryByTitle(/CV preview/)).toBeNull();
  });
});

describe("one h1 with the real evaluation panel (UI-B10)", () => {
  it.each([
    ["the first evaluation is pending", firstEvaluationRunning],
    ["a re-evaluation runs", reEvaluating],
    ["the evaluation failed", candidateDetail({ status: "failed", evaluation: null, lastFailure: { reason: "timed_out", failedAt: "2026-10-24T09:00:00Z" } })],
    ["the candidate is evaluated", evaluated],
  ])("has the name as the only h1 while %s", async (_state, candidate) => {
    answer(candidate);
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual(["Mei Tanaka"]);
  });
});

describe("the Evaluations tab on the details page (S6-B11, S6-AC14, Spec 6 design)", () => {
  it("lists the evaluations in its tab and reads the list again after a re-evaluation", async () => {
    historyApi.listCandidateEvaluations.mockResolvedValueOnce([
      { id: "e-1", evaluatedAt: evaluated.evaluation?.evaluatedAt ?? "", score: 86, fitLabel: "strong", criteriaVersion: 3, isLatest: true },
    ]);
    answer(evaluated);
    await renderPage();
    expect(historyApi.listCandidateEvaluations).not.toHaveBeenCalled();

    openTab("Evaluations");
    await settle();
    const section = within(screen.getByRole("tabpanel", { name: "Evaluations" })).getByRole("region", { name: "Evaluations" });
    expect(within(section).getByRole("link").getAttribute("href")).toBe("/roles/role-1/candidates/cand-1/evaluations/e-1");
    expect(historyApi.listCandidateEvaluations).toHaveBeenCalledWith("role-1", "cand-1");

    openTab("Evaluation");
    answer(reEvaluating, reEvaluated);
    fireEvent.click(within(panel()).getByRole("button", { name: "Re-evaluate" }));
    await settle();
    await settle(INTERVAL);
    expect(within(panel()).getByText("91")).toBeTruthy();

    openTab("Evaluations");
    await settle();
    expect(historyApi.listCandidateEvaluations).toHaveBeenCalledTimes(2);
  });
});
