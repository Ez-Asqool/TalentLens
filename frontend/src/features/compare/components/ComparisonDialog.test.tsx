import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { comparison, comparisonColumn, selectedCandidates } from "@/test/compare";
import type { SelectedCandidate } from "../types";
import { ComparisonDialog } from "./ComparisonDialog";

const api = vi.hoisted(() => ({ getComparison: vi.fn() }));
vi.mock("../api", () => api);

const ROW_LABELS = [
  "Fit score",
  "Years of experience",
  "Evaluated",
  "Summary",
  "Strengths",
  "Gaps",
  "Interview focus areas",
];

beforeEach(() => {
  api.getComparison.mockReset();
});

function evaluationHref(candidateId: string, evaluationId: string): string {
  return `/roles/role-1/candidates/${candidateId}/evaluations/${evaluationId}`;
}

function renderDialog(candidates: SelectedCandidate[]) {
  const onClose = vi.fn();
  const onVersionMissing = vi.fn();
  render(
    <ComparisonDialog
      roleId="role-1"
      roleTitle="Senior Backend Engineer"
      versionNumber={2}
      candidates={candidates}
      evaluationHref={evaluationHref}
      onClose={onClose}
      onVersionMissing={onVersionMissing}
    />,
  );
  return { onClose, onVersionMissing, dialog: screen.getByRole("dialog", { name: "Comparison" }) };
}

async function renderLoaded(candidates: SelectedCandidate[], columns = candidates.map((item) => comparisonColumn(item))) {
  api.getComparison.mockResolvedValue(comparison(columns));
  const view = renderDialog(candidates);
  await screen.findByRole("table");
  return view;
}

function columnNames(): string[] {
  const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
  return headers.slice(1).map((header) => within(header).getAllByText(/./)[0].textContent ?? "");
}

describe("ComparisonDialog: loading (S7-B5, S7-B10)", () => {
  it("asks once with the ids in selection order and shows skeleton columns, one per candidate", () => {
    api.getComparison.mockReturnValue(new Promise(() => {}));
    const candidates = selectedCandidates(MAX_COMPARE_CANDIDATES);

    const { dialog } = renderDialog(candidates);

    expect(api.getComparison).toHaveBeenCalledTimes(1);
    expect(api.getComparison).toHaveBeenCalledWith(
      "role-1",
      2,
      candidates.map((item) => item.candidateId),
    );
    expect(within(dialog).getByText("Loading comparison")).toBeTruthy();
    const grid = dialog.querySelector<HTMLElement>('[aria-busy="true"] [style]');
    expect(grid?.style.getPropertyValue("--compare-columns")).toBe(String(MAX_COMPARE_CANDIDATES));
    expect(within(dialog).getByText("Senior Backend Engineer · Criteria version 2")).toBeTruthy();
    expect(within(dialog).queryByRole("table")).toBeNull();
  });
});

describe("ComparisonDialog: loaded (S7-B6 to S7-B8)", () => {
  it("shows one column per candidate in selection order, with the version in the header (S7-AC6, S7-AC8)", async () => {
    const candidates = selectedCandidates(MAX_COMPARE_CANDIDATES).reverse();
    const { dialog } = await renderLoaded(candidates);

    expect(columnNames()).toEqual(candidates.map((item) => item.name));
    expect(within(dialog).getByText("Senior Backend Engineer · Criteria version 2")).toBeTruthy();
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Comparison table" }).getAttribute("tabindex")).toBe("0");
    expect(
      within(dialog).getByText(
        `Evaluations of ${MAX_COMPARE_CANDIDATES} candidates with criteria version 2, in the order they were selected`,
      ),
    ).toBeTruthy();
  });

  it("shows every part of each evaluation, aligned in labelled rows (S7-AC7)", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    const columns = [
      comparisonColumn(first, { score: 82, fitLabel: "strong", estimatedYears: 1 }),
      comparisonColumn(second, { score: 41, fitLabel: "weak", estimatedYears: 9, evaluatedAt: "2026-10-18T14:30:00Z" }),
    ];
    await renderLoaded([first, second], columns);

    const rowHeaders = within(screen.getByRole("table")).getAllByRole("rowheader").map((cell) => cell.textContent);
    expect(rowHeaders).toEqual(ROW_LABELS);
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    const cellsOf = (label: string) =>
      within(rows[ROW_LABELS.indexOf(label)])
        .getAllByRole("cell")
        .map((cell) => cell.textContent);

    expect(screen.getByText(first.email)).toBeTruthy();
    expect(screen.getByText(second.email)).toBeTruthy();
    expect(cellsOf("Fit score")).toEqual(["82/ 100Strong match", "41/ 100Weak match"]);
    expect(cellsOf("Years of experience")).toEqual(["1 yearAI estimate", "9 yearsAI estimate"]);
    expect(cellsOf("Evaluated")).toEqual([
      formatDateTime("2026-10-16T09:20:00Z"),
      formatDateTime("2026-10-18T14:30:00Z"),
    ]);
    expect(cellsOf("Summary")).toEqual([`Summary of ${first.name}.`, `Summary of ${second.name}.`]);
    expect(cellsOf("Strengths")).toEqual([`Strength of ${first.name}.`, `Strength of ${second.name}.`]);
    expect(cellsOf("Gaps")).toEqual([`Gap of ${first.name}.`, `Gap of ${second.name}.`]);
    expect(cellsOf("Interview focus areas")).toEqual([`Focus for ${first.name}.`, `Focus for ${second.name}.`]);
  });

  it("shows No gaps identified and Not estimated (S7-E9, S7-E10)", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [
      comparisonColumn(first, { gaps: [], estimatedYears: null }),
      comparisonColumn(second),
    ]);

    expect(screen.getAllByText("No gaps identified")).toHaveLength(1);
    expect(screen.getAllByText("Not estimated")).toHaveLength(1);
  });

  it("shows the newer-evaluation note only in that candidate's column (S7-AC9)", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [comparisonColumn(first), comparisonColumn(second, { newerVersion: 4 })]);

    const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
    expect(within(headers[1]).queryByText(/Newer evaluation exists/)).toBeNull();
    expect(within(headers[2]).getByText("Newer evaluation exists (version 4)")).toBeTruthy();
  });

  it("links each column to its evaluation page in a new tab (S7-B7)", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded(candidates);

    for (const candidate of candidates) {
      const link = screen.getByRole("link", {
        name: `Open evaluation of ${candidate.name} (${candidate.email}), opens in a new tab`,
      });
      expect(link.textContent).toBe("Open evaluation");
      expect(link.getAttribute("href")).toBe(evaluationHref(candidate.candidateId, `e-${candidate.candidateId}`));
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect(link.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    }
  });

  it("shows the AI notice and announces the loaded comparison (S7-AC10)", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    const { dialog } = await renderLoaded(candidates);

    expect(within(dialog).getByText("AI-generated assessments. The decision is yours.")).toBeTruthy();
    await waitFor(() =>
      expect(within(dialog).getByText(`Comparison of ${candidates.length} candidates loaded.`).getAttribute("aria-live")).toBe(
        "polite",
      ),
    );
  });

  it("does not rank, sort, or highlight any candidate (S7-B8, S7-AC10)", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    const scores = [40, 90, 60];
    await renderLoaded(
      candidates,
      candidates.map((item, index) => comparisonColumn(item, { score: scores[index % scores.length] })),
    );

    // The order of the selection, not of the scores.
    expect(columnNames()).toEqual(candidates.map((item) => item.name));
    const dialogText = screen.getByRole("dialog").textContent ?? "";
    expect(dialogText).not.toMatch(/\b(best|top|rank|ranked|winner|recommended|#1)\b/i);
    // Every column looks the same: the same classes in every row.
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    for (const [index, row] of rows.entries()) {
      const candidateCells = Array.from(row.querySelectorAll("td, th[scope='col']")).slice(index === 0 ? 1 : 0);
      expect(candidateCells).toHaveLength(candidates.length);
      expect(new Set(candidateCells.map((cell) => cell.className)).size).toBe(1);
    }
  });

  it("shows stored text as plain text, never as HTML (S7-AC15)", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    const hostile = {
      name: "<b>Bold</b> Name",
      email: "x@mail.com<img src=x onerror=alert(1)>",
      summary: "<script>alert(1)</script>Summary",
      strengths: ["<img src=x onerror=alert(2)>"],
      gaps: ["<b>gap</b>"],
      interviewFocus: ["<a href='https://example.com'>focus</a>"],
    };
    const { dialog } = await renderLoaded(
      [{ ...first, name: hostile.name, email: hostile.email }, second],
      [comparisonColumn(first, hostile), comparisonColumn(second)],
    );

    expect(within(dialog).getByText(hostile.name)).toBeTruthy();
    expect(within(dialog).getByText(hostile.summary)).toBeTruthy();
    expect(within(dialog).getByText(hostile.strengths[0])).toBeTruthy();
    expect(dialog.querySelector("script, img, b, a[href='https://example.com']")).toBeNull();
  });
});

describe("ComparisonDialog: error (S7-E5)", () => {
  it("shows the error with Retry, which asks again with the same ids", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES);
    api.getComparison.mockRejectedValueOnce(new ApiError("network"));
    renderDialog(candidates);

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Comparison couldn’t be loaded")).toBeTruthy();
    expect(
      within(alert).getByText("The connection was interrupted before the comparison arrived. Nothing has been lost."),
    ).toBeTruthy();

    api.getComparison.mockResolvedValueOnce(comparison(candidates.map((item) => comparisonColumn(item))));
    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));

    await screen.findByRole("table");
    expect(api.getComparison).toHaveBeenCalledTimes(2);
    expect(api.getComparison.mock.calls[1]).toEqual(api.getComparison.mock.calls[0]);
  });

  it("shows the error state for a refused list of ids (422)", async () => {
    api.getComparison.mockRejectedValue(new ApiError("validation_failed", [{ field: "candidate_id", rule: "too_many" }]));
    const { onVersionMissing } = renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES));

    expect(await screen.findByText("Comparison couldn’t be loaded")).toBeTruthy();
    expect(onVersionMissing).not.toHaveBeenCalled();
  });

  it("hands Not found to the page instead of showing an error (S7-B11, S7-E12)", async () => {
    api.getComparison.mockRejectedValue(new ApiError("not_found"));
    const { onVersionMissing } = renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES));

    await waitFor(() => expect(onVersionMissing).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Comparison couldn’t be loaded")).toBeNull();
  });

  it("shows nothing new when the session has expired (S7-E11)", async () => {
    api.getComparison.mockRejectedValue(new SessionExpiredError());
    renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES));

    await waitFor(() => expect(api.getComparison).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Loading comparison")).toBeTruthy();
  });
});

describe("ComparisonDialog: removed candidates (S7-B10, S7-AC12)", () => {
  it("names a removed candidate with the name kept in the selection and compares the rest", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    const [gone, ...left] = candidates;
    api.getComparison.mockResolvedValue(
      comparison(
        left.map((item) => comparisonColumn(item)),
        { removedCandidateIds: [gone.candidateId] },
      ),
    );
    const { onClose } = renderDialog(candidates);

    const notice = await screen.findByText(`${gone.name} is no longer available and was removed from the comparison.`);
    expect(notice.closest("[role='status']")).not.toBeNull();
    expect(columnNames()).toEqual(left.map((item) => item.name));

    fireEvent.click(screen.getByRole("button", { name: "Close comparison" }));
    expect(onClose).toHaveBeenCalledWith([gone.candidateId]);
  });

  it("shows a message and Close instead of a comparison when too few are left", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES);
    const removed = candidates.slice(MIN_COMPARE_CANDIDATES - 1).map((item) => item.candidateId);
    api.getComparison.mockResolvedValue(
      comparison([], { status: "tooFewLeft", removedCandidateIds: removed }),
    );
    const { onClose, dialog } = renderDialog(candidates);

    expect(
      await within(dialog).findByText(
        `Fewer than ${MIN_COMPARE_CANDIDATES} candidates are left, so there is nothing to compare.`,
      ),
    ).toBeTruthy();
    expect(within(dialog).queryByRole("table")).toBeNull();
    expect(within(dialog).queryByText("AI-generated assessments. The decision is yours.")).toBeNull();
    expect(
      within(dialog).getByText(`${candidates[MIN_COMPARE_CANDIDATES - 1].name} is no longer available and was removed from the comparison.`),
    ).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledWith(removed);
  });
});

describe("ComparisonDialog: closing (S7-B12)", () => {
  it("closes with the close button and with Escape, with nothing removed", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES);
    const { onClose, dialog } = await renderLoaded(candidates);

    fireEvent.keyDown(dialog, { key: "Escape" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Close comparison" }));

    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenNthCalledWith(1, []);
    expect(onClose).toHaveBeenNthCalledWith(2, []);
  });

  it("keeps Tab inside the dialog, through the scroll area and the links", async () => {
    const { dialog } = await renderLoaded(selectedCandidates(MIN_COMPARE_CANDIDATES));
    const lastLink = within(dialog).getAllByRole("link").at(-1) as HTMLElement;

    lastLink.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close comparison" }));

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastLink);
  });
});
