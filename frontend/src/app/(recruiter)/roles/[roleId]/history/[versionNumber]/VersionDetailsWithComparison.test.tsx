import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VersionCandidateRow } from "@/features/history/types";
import { ApiError } from "@/lib/api/errors";
import { MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import { comparison, comparisonColumn } from "@/test/compare";
import { resetScreenWidth, setScreenWidth } from "@/test/candidates";
import { fourVersions, versionCandidatePage, versionCandidateRow, versionDetail, versionList } from "@/test/history";
import barStyles from "@/features/compare/components/SelectionBar.module.css";
import versionStyles from "@/features/history/components/version/VersionDetails.module.css";
import { VersionDetailsWithComparison } from "./VersionDetailsWithComparison";

// Spec 7 on the version page: the selection (S7-B1 to S7-B4) and the popup it opens (S7-B5 to
// S7-B12), with the real history and compare features and their API layers replaced.

const VERSION_PATH = "/roles/role-1/history/2";
const LIMIT = `You can compare up to ${MAX_COMPARE_CANDIDATES} candidates.`;
const SELECT_HINT = `Select ${MIN_COMPARE_CANDIDATES} to ${MAX_COMPARE_CANDIDATES} candidates to compare.`;

const navigation = vi.hoisted(() => ({ search: "", router: { push: vi.fn(), replace: vi.fn() } }));
const historyApi = vi.hoisted(() => ({ getVersion: vi.fn(), listVersions: vi.fn(), listVersionCandidates: vi.fn() }));
const compareApi = vi.hoisted(() => ({ getComparison: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => VERSION_PATH,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("@/features/history/api", () => historyApi);
vi.mock("@/features/compare/api", () => compareApi);

// More rows than can be compared, so the limit can be reached on one page.
const rows: VersionCandidateRow[] = Array.from({ length: MAX_COMPARE_CANDIDATES + 1 }, (_, index) =>
  versionCandidateRow({
    candidateId: `c-${index + 1}`,
    evaluationId: `e-${index + 1}`,
    name: `Candidate ${String.fromCharCode(65 + index)}`,
    email: `candidate.${index + 1}@example.com`,
  }),
);

beforeEach(() => {
  navigation.search = "";
  historyApi.getVersion.mockResolvedValue(versionDetail({ evaluatedCandidateCount: rows.length }));
  historyApi.listVersions.mockResolvedValue(versionList(fourVersions()));
  historyApi.listVersionCandidates.mockResolvedValue(versionCandidatePage(rows));
  compareApi.getComparison.mockReset();
});

afterEach(() => {
  resetScreenWidth();
});

function page(versionParam = "2") {
  return <VersionDetailsWithComparison roleId="role-1" versionParam={versionParam} />;
}

async function renderPage() {
  const view = render(page());
  await screen.findByText(rows[0].name);
  return view;
}

// The router changed the address: show the page for it, as Next.js would.
function navigateTo(rerender: (ui: React.ReactElement) => void, search: string, versionParam = "2") {
  navigation.search = search;
  rerender(page(versionParam));
}

function box(row: VersionCandidateRow): HTMLInputElement {
  return screen.getByRole("checkbox", { name: `Select ${row.name} for comparison` }) as HTMLInputElement;
}

function tick(...picked: VersionCandidateRow[]) {
  picked.forEach((row) => fireEvent.click(box(row)));
}

function bar() {
  return within(screen.getByRole("group", { name: "Selection for comparison" }));
}

function compareButton() {
  return bar().getByRole("button", { name: /Compare/ });
}

describe("selection on the version page (S7-B1 to S7-B4)", () => {
  it("starts with nothing selected and Compare unavailable (S7-AC1, S7-AC2)", async () => {
    await renderPage();

    expect(screen.getAllByRole("checkbox")).toHaveLength(rows.length);
    expect(bar().getByText("0 selected")).toBeTruthy();
    expect(bar().getByText(SELECT_HINT)).toBeTruthy();
    expect(compareButton().getAttribute("aria-disabled")).toBe("true");
    expect((bar().getByRole("button", { name: "Clear selection" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("counts the ticks, announces them, and enables Compare from MIN to MAX (S7-AC2)", async () => {
    await renderPage();

    for (let count = 1; count <= MAX_COMPARE_CANDIDATES; count += 1) {
      tick(rows[count - 1]);
      expect(bar().getByText(`${count} selected`)).toBeTruthy();
      expect(await bar().findByText(`${count} selected.`)).toBeTruthy();
      expect(compareButton().getAttribute("aria-disabled")).toBe(count < MIN_COMPARE_CANDIDATES ? "true" : null);
    }
  });

  it("blocks a tick beyond the limit with a message, and the selection stays at the limit (S7-AC3)", async () => {
    await renderPage();
    tick(...rows.slice(0, MAX_COMPARE_CANDIDATES));
    const extra = rows[MAX_COMPARE_CANDIDATES];

    tick(extra);

    expect(box(extra).checked).toBe(false);
    expect(bar().getByText(`${MAX_COMPARE_CANDIDATES} selected`)).toBeTruthy();
    // The visible message, and the polite announcement on the next frame.
    await waitFor(() =>
      expect(bar().getAllByText(LIMIT).map((message) => message.getAttribute("aria-live"))).toEqual([
        "polite",
        null,
      ]),
    );
    expect(compareButton().getAttribute("aria-disabled")).toBeNull();

    // The message stays until the selection changes.
    tick(rows[0]);
    await waitFor(() => expect(bar().queryAllByText(LIMIT)).toHaveLength(0));
  });

  it("keeps the selection across page, filter, and sort changes, counting those not shown (S7-AC4, S7-E2)", async () => {
    const { rerender } = await renderPage();
    const picked = rows.slice(0, MIN_COMPARE_CANDIDATES + 1);
    tick(...picked);
    const otherPage = [versionCandidateRow({ candidateId: "c-9", evaluationId: "e-9", name: "Someone Else" })];
    historyApi.listVersionCandidates.mockResolvedValue(versionCandidatePage(otherPage, { totalCount: rows.length + 1 }));

    navigateTo(rerender, "fit=strong");
    await screen.findByText("Someone Else");
    expect(bar().getByText(`${picked.length} selected`)).toBeTruthy();
    expect(bar().getByText(`· ${picked.length} not shown on this page`)).toBeTruthy();

    historyApi.listVersionCandidates.mockResolvedValue(versionCandidatePage([rows[0], ...otherPage]));
    navigateTo(rerender, "fit=strong&sort=score_desc&page=2");
    await screen.findByText(rows[0].name);
    expect(bar().getByText(`· ${picked.length - 1} not shown on this page`)).toBeTruthy();
    expect(box(rows[0]).checked).toBe(true);

    historyApi.listVersionCandidates.mockResolvedValue(versionCandidatePage(rows));
    navigateTo(rerender, "");
    await screen.findByText(rows[0].name);
    expect(picked.every((row) => box(row).checked)).toBe(true);
    expect(bar().queryByText(/not shown on this page/)).toBeNull();
  });

  it("clears everything with Clear selection, also hidden candidates (S7-E2)", async () => {
    const { rerender } = await renderPage();
    tick(rows[0], rows[1]);
    historyApi.listVersionCandidates.mockResolvedValue(versionCandidatePage([rows[2]], { totalCount: rows.length }));
    navigateTo(rerender, "fit=weak");
    await waitFor(() => expect(screen.queryByText(rows[0].name)).toBeNull());

    fireEvent.click(bar().getByRole("button", { name: "Clear selection" }));

    expect(bar().getByText("0 selected")).toBeTruthy();
    expect(bar().queryByText(/not shown on this page/)).toBeNull();
    expect(await bar().findByText("0 selected.")).toBeTruthy();
  });

  it("clears the selection when switching to another version (S7-AC5)", async () => {
    const { rerender } = await renderPage();
    tick(rows[0], rows[1]);
    historyApi.getVersion.mockResolvedValue(versionDetail({ versionNumber: 3, evaluatedCandidateCount: rows.length }));

    navigateTo(rerender, "", "3");

    await screen.findByRole("heading", { level: 1, name: "Version 3" });
    await screen.findByText(rows[0].name);
    expect(bar().getByText("0 selected")).toBeTruthy();
    expect(box(rows[0]).checked).toBe(false);
  });

  it("explains that a version with one candidate cannot be compared (S7-E1)", async () => {
    historyApi.getVersion.mockResolvedValue(versionDetail({ evaluatedCandidateCount: 1 }));
    historyApi.listVersionCandidates.mockResolvedValue(versionCandidatePage([rows[0]]));
    await renderPage();

    tick(rows[0]);

    expect(bar().getByText(`At least ${MIN_COMPARE_CANDIDATES} candidates are needed to compare.`)).toBeTruthy();
    expect(compareButton().getAttribute("aria-disabled")).toBe("true");
  });

  it("pins the bar on a phone and keeps room for it under the last card", async () => {
    setScreenWidth(390);
    await renderPage();

    tick(rows[0]);

    const group = screen.getByRole("group", { name: "Selection for comparison" });
    expect(group.className).toBe(barStyles.pinnedBar);
    expect(bar().getByText("1 selected")).toBeTruthy();
    expect(screen.getByRole("list", { name: "Candidates evaluated with this version" })).toBeTruthy();
    expect(document.querySelector(`.${versionStyles.pinnedBarSpace}`)).not.toBeNull();
  });
});

describe("the comparison popup from the version page (S7-B5 to S7-B12)", () => {
  async function openWith(picked: VersionCandidateRow[], result = comparison(picked.map(asColumn))) {
    compareApi.getComparison.mockResolvedValue(result);
    const view = await renderPage();
    tick(...picked);
    const compare = compareButton();
    compare.focus();
    fireEvent.click(compare);
    const dialog = screen.getByRole("dialog", { name: "Comparison" });
    return { ...view, compare, dialog };
  }

  function asColumn(row: VersionCandidateRow) {
    return comparisonColumn({ candidateId: row.candidateId, name: row.name, email: row.email });
  }

  it("opens over the page and asks with the ids in selection order (S7-AC6)", async () => {
    const picked = [rows[2], rows[0], rows[1]];
    const { dialog } = await openWith(picked);

    expect(compareApi.getComparison).toHaveBeenCalledWith("role-1", 2, picked.map((row) => row.candidateId));
    const region = await within(dialog).findByRole("region", { name: "Comparison" });
    const headings = within(region).getAllByRole("heading", { level: 3 });
    // Equal sample scores: the selection order stays (S7-B21).
    expect(headings.map((heading) => heading.textContent)).toEqual(picked.map((row) => row.name));
    expect(within(dialog).getByText("Senior Backend Engineer · Criteria version 2 · Highest score first")).toBeTruthy();
  });

  it("compares the years with the minimum of the version the page shows (S7-B22)", async () => {
    const { dialog } = await openWith(rows.slice(0, MIN_COMPARE_CANDIDATES));
    await within(dialog).findByRole("region", { name: "Comparison" });

    const minimum = versionDetail().minimumYears;
    expect(minimum).not.toBeNull();
    expect(within(dialog).getAllByText(`, min ${minimum}`)).toHaveLength(MIN_COMPARE_CANDIDATES);
  });

  it("closes with Escape, returns focus to Compare, and keeps the selection (S7-AC11)", async () => {
    const picked = rows.slice(0, MIN_COMPARE_CANDIDATES);
    const { dialog, compare } = await openWith(picked);
    await within(dialog).findByRole("region", { name: "Comparison" });

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(compare);
    expect(bar().getByText(`${picked.length} selected`)).toBeTruthy();
    expect(picked.every((row) => box(row).checked)).toBe(true);
    expect(historyApi.listVersionCandidates).toHaveBeenCalledTimes(1);
  });

  it("closes with the close button the same way (S7-AC11)", async () => {
    const picked = rows.slice(0, MAX_COMPARE_CANDIDATES);
    const { dialog, compare } = await openWith(picked);
    await within(dialog).findByRole("region", { name: "Comparison" });

    fireEvent.click(within(dialog).getByRole("button", { name: "Close comparison" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(compare);
    expect(bar().getByText(`${picked.length} selected`)).toBeTruthy();
  });

  it("keeps the selection after an error, and Try again loads the comparison (S7-E5)", async () => {
    const picked = rows.slice(0, MIN_COMPARE_CANDIDATES);
    compareApi.getComparison.mockRejectedValueOnce(new ApiError("network"));
    const { dialog } = await openWith(picked);

    fireEvent.click(await within(dialog).findByRole("button", { name: "Try again" }));

    await within(dialog).findByRole("region", { name: "Comparison" });
    expect(bar().getByText(`${picked.length} selected`)).toBeTruthy();
  });

  it("drops a removed candidate from the selection and reads the list again on close (S7-AC12)", async () => {
    const picked = rows.slice(0, MIN_COMPARE_CANDIDATES + 1);
    const [gone, ...left] = picked;
    const { dialog, compare } = await openWith(picked, comparison(left.map(asColumn), { removedCandidateIds: [gone.candidateId] }));
    await within(dialog).findByText(`${gone.name} is no longer available and was removed from the comparison.`);
    historyApi.listVersionCandidates.mockResolvedValue(versionCandidatePage(rows.filter((row) => row !== gone)));

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(document.activeElement).toBe(compare);
    expect(bar().getByText(`${left.length} selected`)).toBeTruthy();
    await waitFor(() => expect(historyApi.listVersionCandidates).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(gone.name)).toBeNull());
    expect(left.every((row) => box(row).checked)).toBe(true);
  });

  it("shows too few left, and Close leaves the rest selected (S7-AC12)", async () => {
    const picked = rows.slice(0, MIN_COMPARE_CANDIDATES);
    const removed = picked.slice(MIN_COMPARE_CANDIDATES - 1).map((row) => row.candidateId);
    const { dialog, compare } = await openWith(picked, comparison([], { status: "tooFewLeft", removedCandidateIds: removed }));

    fireEvent.click(await within(dialog).findByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(compare);
    expect(bar().getByText(`${MIN_COMPARE_CANDIDATES - 1} selected`)).toBeTruthy();
    expect(compareButton().getAttribute("aria-disabled")).toBe("true");
  });

  it("shows the Not found page when the role or version is gone (S7-B11, S7-E12)", async () => {
    compareApi.getComparison.mockRejectedValue(new ApiError("not_found"));
    await renderPage();
    tick(...rows.slice(0, MIN_COMPARE_CANDIDATES));

    fireEvent.click(compareButton());

    expect(await screen.findByText("Version not found")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does nothing when Compare is unavailable", async () => {
    await renderPage();
    tick(rows[0]);

    fireEvent.click(compareButton());

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(compareApi.getComparison).not.toHaveBeenCalled();
  });
});
