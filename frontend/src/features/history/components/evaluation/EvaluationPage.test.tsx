import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { formatTime } from "@/lib/dates";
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
    expect(screen.getByRole("status").textContent).toBe("Loading evaluation");
  });

  it("shows the latest evaluation in full, with its date, criteria version link, and marker", async () => {
    await renderEvaluation();

    expect(api.getEvaluation).toHaveBeenCalledWith("role-1", "cand-1", "eval-1");
    const nameLink = screen.getByRole("link", { name: "Priya Raman" });
    expect(nameLink.getAttribute("href")).toBe("/roles/role-1/candidates/cand-1");
    expect(screen.getByRole("link", { name: /Back to candidate/ }).getAttribute("href")).toBe("/roles/role-1/candidates/cand-1");
    expect(screen.getByText(`Evaluated 24 Oct 2026 at ${formatTime("2026-10-24T10:05:00Z")}`)).toBeTruthy();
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
    expect(result.getByText("6 years")).toBeTruthy();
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

  it("shows the error with Retry and announces the evaluation after Retry", async () => {
    api.getEvaluation.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(evaluationDetail());
    render(page());

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { level: 1, name: "Evaluation couldn’t be loaded" })).toBeTruthy();
    expect(alert.textContent).toContain("The connection was interrupted before the evaluation arrived. Nothing has been lost.");

    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("heading", { level: 1, name: "Priya Raman" });
    await act(async () => {});
    expect(screen.getByText("Evaluation loaded.")).toBeTruthy();
  });

  it("shows the Candidate not found page unchanged for a missing or someone else's evaluation (S6-B15, S6-E8)", async () => {
    api.getEvaluation.mockRejectedValue(new ApiError("not_found"));
    render(page());
    expect(await screen.findByRole("heading", { level: 1, name: "Candidate not found" })).toBeTruthy();
    expect(screen.getByText("This candidate doesn’t exist, or you don’t have access to it.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to candidates" }).getAttribute("href")).toBe("/roles/role-1/candidates");
  });
});
