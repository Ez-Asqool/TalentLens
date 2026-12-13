import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { MAX_SCORE } from "@/lib/constants";
import { evaluationDetail } from "@/test/history";
import { EvaluationPage } from "./EvaluationPage";

const api = vi.hoisted(() => ({ getEvaluation: vi.fn() }));
vi.mock("../../api", () => api);

function page() {
  return <EvaluationPage roleId="role-1" candidateId="cand-1" evaluationId="eval-1" />;
}

async function renderEvaluation(evaluation = evaluationDetail()) {
  api.getEvaluation.mockResolvedValue(evaluation);
  render(page());
  await screen.findByRole("heading", { level: 1, name: evaluation.candidateName });
}

describe("EvaluationPage (screen 11, S6-B12, S6-B13)", () => {
  it("shows the skeleton while loading", () => {
    api.getEvaluation.mockReturnValue(new Promise(() => {}));
    render(page());
    expect(screen.getByRole("heading", { level: 1, name: "Loading evaluation" })).toBeTruthy();
  });

  it("shows the latest evaluation in full, with its date, criteria version link, and marker", async () => {
    await renderEvaluation();

    expect(api.getEvaluation).toHaveBeenCalledWith("role-1", "cand-1", "eval-1");
    const nameLink = screen.getByRole("link", { name: "Priya Raman" });
    expect(nameLink.getAttribute("href")).toBe("/roles/role-1/candidates/cand-1");
    expect(screen.getByRole("link", { name: "Back to evaluations" }).getAttribute("href")).toBe(
      "/roles/role-1/candidates/cand-1?tab=evaluations",
    );
    expect(screen.getByText("Evaluated by criteria version 4, 24 Oct 2026")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Criteria version 4" }).getAttribute("href")).toBe("/roles/role-1/history/4");
    expect(screen.getByText("Latest evaluation")).toBeTruthy();
    expect(screen.queryByText("Not the latest evaluation of this candidate")).toBeNull();

    const result = within(screen.getByRole("region", { name: "Evaluation result" }));
    expect(result.getByText("72")).toBeTruthy();
    expect(result.getByText("Possible match")).toBeTruthy();
    expect(result.getByText("Backend engineer with six years in Python and Go.")).toBeTruthy();
    expect(result.getByText("Six years of backend work.")).toBeTruthy();
    expect(result.getByText("Kubernetes appears only as used.")).toBeTruthy();
    expect(result.getByText("How she would design an API that other teams depend on.")).toBeTruthy();
    const years = within(result.getByRole("region", { name: "Years of experience" }));
    expect(years.getByText("6")).toBeTruthy();
    expect(years.getByText("years")).toBeTruthy();
    expect(result.getByText("AI estimate")).toBeTruthy();
    expect(result.getByText("AI-generated assessment. The decision is yours.")).toBeTruthy();
    // No notes for the newest evaluation of the current criteria (S6-E1).
    expect(screen.queryByText("Based on an older version of the criteria")).toBeNull();
    expect(screen.queryByText(/Only part of this CV/)).toBeNull();
  });

  it("marks an older evaluation, with the older-criteria and truncated notes (S6-AC16, S6-AC21, S5-AC10)", async () => {
    await renderEvaluation(
      evaluationDetail({ candidateName: "Daniel Okafor", criteriaVersion: 2, isLatest: false, criteriaOutdated: true, textTruncated: true }),
    );
    expect(screen.getByText("Not the latest evaluation of this candidate")).toBeTruthy();
    expect(screen.queryByText("Latest evaluation")).toBeNull();
    const result = screen.getByRole("region", { name: "Evaluation result" });
    const older = within(result).getByText("Based on an older version of the criteria");
    const truncated = within(result).getByText("Only part of this CV was assessed because it is very long.");
    expect(older.compareDocumentPosition(truncated) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("link", { name: "Criteria version 2" }).getAttribute("href")).toBe("/roles/role-1/history/2");
  });

  it("shows No gaps identified and Not estimated when the result has none", async () => {
    await renderEvaluation(evaluationDetail({ gaps: [], estimatedYears: null }));
    expect(screen.getByText("No gaps identified")).toBeTruthy();
    expect(screen.getByText("Not estimated")).toBeTruthy();
  });

  it("shows every text as plain text, never HTML (S6-AC19)", async () => {
    await renderEvaluation(
      evaluationDetail({
        candidateName: "<b>Priya</b>",
        summary: "<script>alert(1)</script>",
        strengths: ["<img src=x onerror=alert(1)>"],
      }),
    );
    expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
    expect(document.querySelector("main script, h1 b, img")).toBeNull();
  });

  it("offers no action besides links: no Re-evaluate, Edit, or Delete (S6-B14)", async () => {
    await renderEvaluation();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("shows the error with Try again and announces the evaluation after Try again", async () => {
    api.getEvaluation.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(evaluationDetail());
    render(page());

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { level: 1, name: "Evaluation couldn’t be loaded" })).toBeTruthy();
    expect(alert.textContent).toContain("The connection was interrupted before the evaluation arrived. Nothing has been lost.");

    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { level: 1, name: "Priya Raman" });
    await act(async () => {});
    expect(screen.getByText("Evaluation loaded.")).toBeTruthy();
  });

  it("shows Evaluation not found for a missing or someone else's evaluation (S6-B15, S6-B20, S6-E8, S6-AC24)", async () => {
    api.getEvaluation.mockRejectedValue(new ApiError("not_found"));
    render(page());
    expect(await screen.findByRole("heading", { level: 1, name: "Evaluation not found" })).toBeTruthy();
    expect(screen.getByText("This evaluation doesn’t exist, or you don’t have access to it.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to evaluations" }).getAttribute("href")).toBe(
      "/roles/role-1/candidates/cand-1?tab=evaluations",
    );
  });

  it("has exactly one h1 in every state (UI-B10, UI-AC11)", async () => {
    api.getEvaluation.mockReturnValue(new Promise(() => {}));
    const loading = render(page());
    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual(["Loading evaluation"]);
    loading.unmount();

    await renderEvaluation();
    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual(["Priya Raman"]);
    cleanup();

    api.getEvaluation.mockRejectedValue(new ApiError("network"));
    render(page());
    await screen.findByRole("alert");
    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual(["Evaluation couldn’t be loaded"]);
    cleanup();

    api.getEvaluation.mockRejectedValue(new ApiError("not_found"));
    render(page());
    await screen.findByText("This evaluation doesn’t exist, or you don’t have access to it.");
    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual(["Evaluation not found"]);
  });

  it("puts the context, the name linked to the candidate, and Back to evaluations in the header (S6-B12, S6-B19, S6-AC23)", async () => {
    await renderEvaluation();
    const header = screen.getByRole("banner");
    const heading = within(header).getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("Priya Raman");
    expect(within(heading).getByRole("link").getAttribute("href")).toBe("/roles/role-1/candidates/cand-1");
    expect(within(header).getByText("Evaluation")).toBeTruthy();
    const back = screen.getByRole("link", { name: "Back to evaluations" });
    expect(back.getAttribute("href")).toBe("/roles/role-1/candidates/cand-1?tab=evaluations");
    expect(back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Back to candidate$|Back to candidates/ })).toBeNull();
  });

  it("shows the marker and the criteria version link in the header meta line (S6-B12, S6-B13)", async () => {
    await renderEvaluation(evaluationDetail({ criteriaVersion: 3, isLatest: false }));
    const header = within(screen.getByRole("banner"));
    expect(header.getByText("Not the latest evaluation of this candidate")).toBeTruthy();
    expect(header.getByRole("link", { name: "Criteria version 3" }).getAttribute("href")).toBe("/roles/role-1/history/3");
  });

  it.each([
    { fitLabel: "strong" as const, score: 86, word: "Strong match" },
    { fitLabel: "possible" as const, score: 62, word: "Possible match" },
    { fitLabel: "weak" as const, score: 30, word: "Weak match" },
  ])("shows the score ring with $score and $word (S5-B25)", async ({ fitLabel, score, word }) => {
    await renderEvaluation(evaluationDetail({ fitLabel, score }));
    const scoreCard = screen.getByRole("region", { name: "Fit score" });
    expect(scoreCard.textContent).toContain(`Fit score${score}/ ${MAX_SCORE}`);
    expect(within(scoreCard).getByRole("heading", { level: 3, name: word })).toBeTruthy();
    expect(within(scoreCard).getByTestId("score-ring-fill")).toBeTruthy();
  });

  it("has no Download CV or Delete candidate in the header (S6-B14)", async () => {
    await renderEvaluation();
    expect(screen.queryByRole("button", { name: /Download CV|Delete candidate/ })).toBeNull();
    expect(screen.queryByText("Download CV")).toBeNull();
    expect(screen.queryByRole("group", { name: "Candidate actions" })).toBeNull();
  });
});
