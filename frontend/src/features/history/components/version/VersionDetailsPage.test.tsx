import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import buttonStyles from "@/components/Button.module.css";
import stateStyles from "@/components/StateBlock.module.css";
import { ApiError } from "@/lib/api/errors";
import { formatDateTime, formatTime } from "@/lib/dates";
import { DEFAULT_FILTERS } from "@/lib/listQuery";
import { resetScreenWidth, setScreenWidth } from "@/test/candidates";
import { chooseOption, optionNames, selectTrigger, selectedText } from "@/test/select";
import {
  fourVersions,
  versionCandidatePage,
  versionCandidateRow,
  versionDetail,
  versionList,
} from "@/test/history";
import type { VersionSelection } from "../../types";
import { VersionDetailsPage } from "./VersionDetailsPage";

const VERSION_PATH = "/roles/role-1/history/2";

const navigation = vi.hoisted(() => ({
  search: "",
  router: { push: vi.fn(), replace: vi.fn() },
}));
const api = vi.hoisted(() => ({ getVersion: vi.fn(), listVersions: vi.fn(), listVersionCandidates: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => VERSION_PATH,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("../../api", () => api);

const twoRows = [
  versionCandidateRow({ candidateId: "c-7", evaluationId: "e-7", name: "Tomás Herrera", newerVersion: 4 }),
  versionCandidateRow({
    candidateId: "c-8",
    evaluationId: "e-8",
    name: "Amélie Durand",
    email: "amelie.durand@example.com",
    score: 63,
    estimatedYears: null,
    evaluatedAt: "2026-10-17T11:52:00Z",
  }),
];

// The route gives the page its selection (Spec 7); here a stand-in that records what it gets.
const selection = vi.hoisted(() => ({ selectedIds: new Set<string>(), onToggle: vi.fn(), render: vi.fn() }));

beforeEach(() => {
  navigation.search = "";
  selection.selectedIds = new Set();
  selection.onToggle.mockReset();
  selection.render.mockReset().mockReturnValue(<p>Selection bar</p>);
  api.getVersion.mockResolvedValue(versionDetail());
  api.listVersions.mockResolvedValue(versionList(fourVersions()));
  api.listVersionCandidates.mockResolvedValue(versionCandidatePage(twoRows));
});

afterEach(() => {
  resetScreenWidth();
});

function page(versionParam = "2") {
  return <VersionDetailsPage roleId="role-1" versionParam={versionParam} selection={selection as VersionSelection} />;
}

async function renderVersion(search = "", versionParam = "2") {
  navigation.search = search;
  const view = render(page(versionParam));
  await waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe("Loading version"));
  return view;
}

async function renderWithRows(search = "") {
  const view = await renderVersion(search);
  await screen.findByText("Tomás Herrera");
  return view;
}

function openFilters() {
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
}

function candidatesArea() {
  return within(screen.getByRole("region", { name: "Candidates evaluated with this version" }));
}

describe("VersionDetailsPage: the version (S6-B2 to S6-B4)", () => {
  it.each(["abc", "0", "-2", "1.5", "99999999999"])(
    "shows Not found for the version number %j without a request (S6-E9)",
    (versionParam) => {
      render(page(versionParam));
      expect(screen.getByRole("heading", { level: 1, name: "Version not found" })).toBeTruthy();
      expect(api.getVersion).not.toHaveBeenCalled();
      expect(api.listVersionCandidates).not.toHaveBeenCalled();
    },
  );

  it("shows the page skeleton while loading", () => {
    api.getVersion.mockReturnValue(new Promise(() => {}));
    render(page());
    expect(screen.getByRole("heading", { level: 1, name: "Loading version" }).getAttribute("aria-busy")).toBe("true");
  });

  it("shows an older version read only, exactly as saved, with its date and count", async () => {
    await renderVersion();

    expect(api.getVersion).toHaveBeenCalledWith("role-1", 2);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Version 2");
    expect(screen.queryByText("Current")).toBeNull();
    expect(
      screen.getByText(`Created 10 Oct 2026 at ${formatTime("2026-10-10T15:04:00Z")} · 6 candidates evaluated`),
    ).toBeTruthy();
    expect(screen.getByText("Senior Backend Engineer")).toBeTruthy();
    expect(screen.getByText("This is the version as it was saved. It cannot be changed.")).toBeTruthy();
    // The sidebar replaces the back link (UI-B6, UI-AC7).
    expect(screen.queryByRole("link", { name: /Back to history/ })).toBeNull();

    const description = within(screen.getByRole("region", { name: "Description" }));
    expect(description.getByText(/We’re looking for a senior backend engineer\./).textContent).toBe(
      "We’re looking for a senior backend engineer.\n\nYou’ll join a team of six engineers.",
    );
    expect(screen.queryByText("Shown on the application page")).toBeNull();

    const criteria = within(screen.getByRole("region", { name: "Criteria" }));
    expect(criteria.getByText("Never shown to candidates")).toBeTruthy();
    expect(criteria.getByText("Go")).toBeTruthy();
    expect(criteria.getByText("Terraform")).toBeTruthy();
    expect(criteria.getByText("5 years")).toBeTruthy();
    expect(criteria.getByText("Production ownership")).toBeTruthy();
    expect(criteria.getByText("Has run a service in production, including on-call.")).toBeTruthy();
  });

  it("shows the Current label on the latest version", async () => {
    api.getVersion.mockResolvedValue(versionDetail({ versionNumber: 4, isCurrent: true }));
    await renderVersion("", "4");
    // The marker beside the title, and the badge of the version shown in the Version field.
    expect(screen.getAllByText("Current")).toHaveLength(2);
    expect(selectedText("Version")).toBe("Version 4 Current");
  });

  it("switches version with the shared Select, newest first, Current on the latest (S6-B4, S6-AC7, UI-B12)", async () => {
    await renderVersion("fit=strong");

    expect(selectedText("Version")).toBe("Version 2");
    fireEvent.click(selectTrigger("Version"));
    expect(screen.getByRole("listbox", { name: "Version" })).toBeTruthy();
    expect(optionNames()).toEqual(["Version 4 Current", "Version 3", "Version 2", "Version 1"]);
    expect(screen.getByRole("option", { name: "Version 2" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.click(screen.getByRole("option", { name: "Version 3" }));
    expect(navigation.router.push).toHaveBeenCalledWith("/roles/role-1/history/3");
  });

  it("shows minimum years and custom criteria as None when the version has none", async () => {
    api.getVersion.mockResolvedValue(versionDetail({ preferredSkills: [], minimumYears: null, customCriteria: [] }));
    await renderVersion();
    const criteria = within(screen.getByRole("region", { name: "Criteria" }));
    expect(criteria.getByText("No minimum")).toBeTruthy();
    expect(criteria.getAllByText("None")).toHaveLength(2);
  });

  it("shows a very long description and custom criteria in full, as plain text (S6-E11, S6-AC19)", async () => {
    const longText = `${"A long paragraph about the team. ".repeat(150)}<b>bold</b> <script>alert(1)</script>`;
    api.getVersion.mockResolvedValue(
      versionDetail({ description: longText, customCriteria: [{ name: "<i>Name</i>", description: longText }] }),
    );
    await renderVersion();
    expect(screen.getAllByText((_, element) => element?.textContent === longText).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("<i>Name</i>")).toBeTruthy();
    expect(document.querySelector("b, i, script")).toBeNull();
  });

  it("shows the page error with Try again when the version cannot be loaded (S6-E14, S6-E15)", async () => {
    api.getVersion.mockRejectedValueOnce(new ApiError("network"));
    render(page());

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { level: 1, name: "Version couldn’t be loaded" })).toBeTruthy();
    expect(alert.textContent).toContain("The connection was interrupted before the version arrived. Nothing has been lost.");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Version 2" })).toBeTruthy();
  });

  it("shows Version not found for a missing version of the user's role (S6-B15, S6-E9)", async () => {
    api.getVersion.mockRejectedValue(new ApiError("not_found"));
    render(page());
    expect(await screen.findByRole("heading", { level: 1, name: "Version not found" })).toBeTruthy();
  });

  it("shows Role not found for a missing or someone else's role (S6-B15)", async () => {
    api.getVersion.mockRejectedValue(new ApiError("not_found"));
    api.listVersions.mockRejectedValue(new ApiError("not_found"));
    render(page());
    expect(await screen.findByRole("heading", { level: 1, name: "Role not found" })).toBeTruthy();
  });

  it("offers no control that changes the version (S6-B14, S6-AC6)", async () => {
    await renderWithRows();
    openFilters();
    const names = screen.getAllByRole("button").map((button) => button.textContent);
    expect(names).toEqual(expect.arrayContaining(["Apply", "Clear filters"]));
    expect(names.some((name) => /Edit|Delete|Re-evaluate|Save|Compare/.test(name ?? ""))).toBe(false);
    expect(screen.queryAllByRole("textbox").every((input) => input.closest("section")?.getAttribute("aria-label") === "Filter and sort")).toBe(true);
  });
});

describe("VersionDetailsPage: the candidates of the version (S6-B5 to S6-B10)", () => {
  it("lists each candidate's evaluation for this version with the Spec 4 columns", async () => {
    await renderWithRows();

    expect(api.listVersionCandidates).toHaveBeenCalledWith("role-1", 2, {
      filters: DEFAULT_FILTERS,
      sort: "newest",
      page: 1,
    });
    const area = candidatesArea();
    expect(area.getByText("6 candidates evaluated")).toBeTruthy();
    const table = area.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Select for comparison",
      "Candidate",
      "Score",
      "Fit",
      "Experience",
      "Evaluated",
    ]);
    expect(table.querySelector("caption")?.textContent).toBe("Candidates evaluated with Version 2, newest evaluation first");

    const first = within(area.getAllByRole("row")[1]);
    expect(first.getByRole("link", { name: "Tomás Herrera" }).getAttribute("href")).toBe(
      "/roles/role-1/candidates/c-7/evaluations/e-7",
    );
    expect(first.getByText("tomas.herrera@example.com")).toBeTruthy();
    expect(first.getByText("74")).toBeTruthy();
    expect(first.getByText("Possible match")).toBeTruthy();
    expect(first.getByText("7 years")).toBeTruthy();
    expect(first.getByText("AI estimate")).toBeTruthy();
    expect(first.getByText(formatDateTime("2026-10-16T09:20:00Z"))).toBeTruthy();

    const second = within(area.getAllByRole("row")[2]);
    expect(second.getByText("Not estimated")).toBeTruthy();
    expect(area.getByRole("navigation", { name: "Pagination" }).textContent).toContain("Showing page 1 of 1 · 2 candidates");
  });

  it("shows the newer-evaluation note only on rows whose latest evaluation used a newer version (S6-B6, S6-AC10)", async () => {
    await renderWithRows();
    const rows = candidatesArea().getAllByRole("row");
    expect(within(rows[1]).getByText("Newer evaluation exists (version 4)")).toBeTruthy();
    expect(within(rows[2]).queryByText(/Newer evaluation exists/)).toBeNull();
  });

  it("uses the candidate list's filter bar without Status, with the History sort words (S6-B7, S6-B8)", async () => {
    await renderWithRows();
    openFilters();
    const panel = within(screen.getByRole("region", { name: "Filter and sort" }));
    expect(panel.queryByRole("button", { name: /^Status / })).toBeNull();
    expect(panel.getByRole("group", { name: "Fit" })).toBeTruthy();
    expect(selectTrigger("Fit label", panel)).toBeTruthy();
    expect(panel.getByRole("group", { name: "Score" })).toBeTruthy();
    expect(panel.getByRole("group", { name: "Years · AI estimate" })).toBeTruthy();
    fireEvent.click(selectTrigger("Sort order", panel));
    expect(optionNames()).toEqual([
      "Newest evaluation first",
      "Highest score first",
      "Lowest score first",
    ]);
  });

  it("applies filters and sort to page 1 in the address (S6-B9, S6-AC13)", async () => {
    await renderWithRows("page=3");
    openFilters();
    chooseOption("Fit label", "Strong match");
    fireEvent.change(screen.getAllByLabelText("Min")[0], { target: { value: "60" } });
    chooseOption("Sort order", "Highest score first");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(navigation.router.push).toHaveBeenCalledWith(`${VERSION_PATH}?fit=strong&score_min=60&sort=score_desc`, {
      scroll: false,
    });
  });

  it("reads the filters, sort, and page from the address, so a reload keeps them (S6-AC13)", async () => {
    api.listVersionCandidates.mockResolvedValue(
      versionCandidatePage(twoRows, { page: 2, pageCount: 2, matchingCount: 11, totalCount: 30 }),
    );
    await renderWithRows("fit=possible&years_min=3&sort=score_asc&page=2");
    expect(api.listVersionCandidates).toHaveBeenCalledWith("role-1", 2, {
      filters: { ...DEFAULT_FILTERS, fit: "possible", yearsMin: "3" },
      sort: "score_asc",
      page: 2,
    });
    expect(selectedText("Fit label")).toBe("Possible match");
    expect(screen.getByRole("navigation", { name: "Pagination" }).textContent).toContain(
      "Showing page 2 of 2 · 11 of 30 candidates match",
    );
    fireEvent.click(screen.getByRole("button", { name: /Previous/ }));
    expect(navigation.router.push).toHaveBeenCalledWith(`${VERSION_PATH}?fit=possible&years_min=3&sort=score_asc`, {
      scroll: false,
    });
  });

  it("removes a status from the address and never sends it (S6-B17)", async () => {
    await renderWithRows("status=failed&fit=weak");
    expect(navigation.router.replace).toHaveBeenCalledWith(`${VERSION_PATH}?fit=weak`, { scroll: false });
    const asked = api.listVersionCandidates.mock.calls[0][2];
    expect(asked.filters.status).toBe("all");
    expect(asked.filters.fit).toBe("weak");
  });

  it("shows the last page when the address asks beyond it (S6-E10, S6-E12)", async () => {
    api.listVersionCandidates.mockResolvedValue(versionCandidatePage(twoRows, { page: 2, pageCount: 2, totalCount: 12, matchingCount: 12 }));
    await renderWithRows("page=9");
    expect(navigation.router.replace).toHaveBeenCalledWith(`${VERSION_PATH}?page=2`, { scroll: false });
  });

  it("gives page 1 for an invalid page in the address (S6-E10)", async () => {
    await renderWithRows("page=abc");
    expect(api.listVersionCandidates.mock.calls[0][2].page).toBe(1);
    expect(navigation.router.replace).toHaveBeenCalledWith(VERSION_PATH, { scroll: false });
  });

  it("shows the empty state without a filter bar for a version nobody was evaluated with (S6-E2, S6-AC20)", async () => {
    api.getVersion.mockResolvedValue(versionDetail({ versionNumber: 4, isCurrent: true, evaluatedCandidateCount: 0 }));
    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([]));
    await renderVersion("", "4");

    expect(
      await screen.findByRole("heading", { level: 3, name: "No candidates were evaluated with this version yet" }),
    ).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Filter and sort" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(candidatesArea().getByText("0 candidates evaluated")).toBeTruthy();
  });

  it("shows No candidates match with Clear filters, which keeps the sort (S6-E3)", async () => {
    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([], { matchingCount: 0, totalCount: 6 }));
    await renderVersion("fit=strong&score_min=90&sort=score_desc");

    expect(await screen.findByRole("heading", { level: 3, name: "No candidates match" })).toBeTruthy();
    expect(screen.getByText("None of the 6 candidates match these filters. Try wider ranges, or clear the filters.")).toBeTruthy();
    const clearButtons = screen.getAllByRole("button", { name: "Clear filters" });
    fireEvent.click(clearButtons[clearButtons.length - 1]);
    expect(navigation.router.push).toHaveBeenCalledWith(`${VERSION_PATH}?sort=score_desc`, { scroll: false });
  });

  it("shows inline errors and no list for invalid filters in the address (design frame V7)", async () => {
    await renderVersion("score_min=high&years_max=80");

    expect(await screen.findByText("Fix the filters to see candidates.")).toBeTruthy();
    expect(screen.getByText("Min: Enter a whole number.")).toBeTruthy();
    expect(screen.getByText("Max: Enter years from 0 to 60.")).toBeTruthy();
    expect(screen.getByText("2 filters need a fix before they can be applied.")).toBeTruthy();
    expect(api.listVersionCandidates).not.toHaveBeenCalled();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows the backend's rule codes when it judges a filter differently", async () => {
    api.listVersionCandidates.mockRejectedValue(
      new ApiError("validation_failed", [{ field: "score_min", rule: "min_above_max" }]),
    );
    await renderVersion("score_min=50&score_max=60");
    expect(await screen.findByText("Min: Minimum must not be more than maximum.")).toBeTruthy();
    expect(screen.getByText("Fix the filters to see candidates.")).toBeTruthy();
  });

  it("keeps the criteria visible when the candidates fail, with Try again and no partial list (S6-E14)", async () => {
    api.listVersionCandidates.mockRejectedValueOnce(new ApiError("network"));
    await renderVersion();

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { level: 3, name: "Candidates couldn’t be loaded" })).toBeTruthy();
    expect(alert.textContent).toContain("The connection was interrupted before the list arrived. Nothing has been lost.");
    expect(screen.getByRole("region", { name: "Criteria" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Filter and sort" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Tomás Herrera")).toBeTruthy();
  });

  it.each([
    [
      "the empty state, with its sentence and no button",
      () => {
        api.getVersion.mockResolvedValue(versionDetail({ versionNumber: 4, isCurrent: true, evaluatedCandidateCount: 0 }));
        api.listVersionCandidates.mockResolvedValue(versionCandidatePage([]));
      },
      "4",
      "",
      "No candidates were evaluated with this version yet",
      null,
    ],
    [
      "No candidates match, with a Secondary Clear filters",
      () => api.listVersionCandidates.mockResolvedValue(versionCandidatePage([], { matchingCount: 0, totalCount: 6 })),
      "2",
      "fit=strong",
      "No candidates match",
      "Clear filters",
    ],
    [
      "the error, with a Secondary Try again",
      () => api.listVersionCandidates.mockRejectedValueOnce(new ApiError("network")),
      "2",
      "",
      "Candidates couldn’t be loaded",
      "Try again",
    ],
  ])("draws %s as a section-level block with an h3 (D-87)", async (_, arrange, versionParam, search, title, action) => {
    arrange();
    await renderVersion(search, versionParam);

    const heading = await screen.findByRole("heading", { level: 3, name: title });
    const block = heading.closest("section")!;
    expect(block.classList.contains(stateStyles.section)).toBe(true);
    const buttons = within(block).queryAllByRole("button");
    if (action === null) {
      expect(buttons).toHaveLength(0);
      return;
    }
    expect(buttons.map((button) => button.textContent)).toEqual([action]);
    expect(buttons[0].classList.contains(buttonStyles.secondary)).toBe(true);
  });

  it("says where the candidates of an unused version will appear (D-87)", async () => {
    api.getVersion.mockResolvedValue(versionDetail({ versionNumber: 4, isCurrent: true, evaluatedCandidateCount: 0 }));
    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([]));
    await renderVersion("", "4");

    const heading = await screen.findByRole("heading", { level: 3, name: "No candidates were evaluated with this version yet" });
    expect(within(heading.closest("section")!).getByText("Candidates evaluated while this version is the current criteria are listed here.")).toBeTruthy();
  });

  it("shows Not found when the version disappears while its list loads", async () => {
    api.listVersionCandidates.mockRejectedValue(new ApiError("not_found"));
    await renderVersion();
    expect(await screen.findByRole("heading", { level: 1, name: "Version not found" })).toBeTruthy();
  });

  it("shows names, emails, and scores as plain text (S6-AC19)", async () => {
    api.listVersionCandidates.mockResolvedValue(
      versionCandidatePage([versionCandidateRow({ name: "<img src=x onerror=alert(1)>", email: "<b>a@b.c</b>" })]),
    );
    await renderVersion();
    expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeTruthy();
    expect(screen.getByText("<b>a@b.c</b>")).toBeTruthy();
    expect(document.querySelector("img, tbody b")).toBeNull();
  });
});

describe("VersionDetailsPage: the selection checkbox and the selection slot (S6-B10, S7-B1)", () => {
  it("gives every row a checkbox with its own label that hands the row to the route (S7-AC1)", async () => {
    await renderWithRows();
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((box) => box.getAttribute("aria-label"))).toEqual([
      "Select Tomás Herrera for comparison",
      "Select Amélie Durand for comparison",
    ]);
    expect(boxes.every((box) => !box.checked)).toBe(true);

    fireEvent.click(boxes[1]);

    expect(selection.onToggle).toHaveBeenCalledWith(twoRows[1]);
    expect(api.listVersionCandidates).toHaveBeenCalledTimes(1);
  });

  it("ticks the rows the route says are selected", async () => {
    selection.selectedIds = new Set(["c-8"]);
    await renderWithRows();

    expect((screen.getByRole("checkbox", { name: "Select Tomás Herrera for comparison" }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("checkbox", { name: "Select Amélie Durand for comparison" }) as HTMLInputElement).checked).toBe(true);
  });

  it("puts the selection bar between the filters and the rows, with the rows on screen and the count", async () => {
    await renderWithRows();

    const bar = screen.getByText("Selection bar");
    const table = screen.getByRole("table");
    expect(bar.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const context = selection.render.mock.lastCall?.[0];
    expect([...context.shownIds]).toEqual(["c-7", "c-8"]);
    expect(context.versionCandidateCount).toBe(2);
    expect(context.version.versionNumber).toBe(2);
  });

  it("shows the selection bar when the filters match nobody, with no rows on screen", async () => {
    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([], { totalCount: 6, matchingCount: 0 }));
    await renderVersion("?fit=strong");
    await screen.findByText("No candidates match");

    expect(screen.getByText("Selection bar")).toBeTruthy();
    expect([...selection.render.mock.lastCall?.[0].shownIds]).toEqual([]);
  });

  it("uses the version's count while the filters in the address are invalid", async () => {
    await renderVersion("?score_min=high");
    await screen.findByText("Fix the filters to see candidates.");

    expect(selection.render.mock.lastCall?.[0].versionCandidateCount).toBe(6);
  });

  it("has no selection bar for a version without candidates, or while the list loads or fails", async () => {
    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([]));
    await renderVersion();
    await screen.findByText("No candidates were evaluated with this version yet");
    expect(screen.queryByText("Selection bar")).toBeNull();
  });

  it("reads the list again for the route without hiding the rows", async () => {
    await renderWithRows();
    const context = selection.render.mock.lastCall?.[0];

    act(() => context.refreshList());

    expect(screen.getByText("Tomás Herrera")).toBeTruthy();
    await waitFor(() => expect(api.listVersionCandidates).toHaveBeenCalledTimes(2));
  });

  it("shows Version not found when the route says the version is gone", async () => {
    await renderWithRows();

    act(() => selection.render.mock.lastCall?.[0].markVersionMissing());

    expect(await screen.findByText("Version not found")).toBeTruthy();
  });
});

describe("VersionDetailsPage: tablet and mobile layouts", () => {
  it("folds the evaluation date under the email on tablet", async () => {
    setScreenWidth(834);
    await renderWithRows();
    const headers = within(screen.getByRole("table")).getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).not.toContain("Evaluated");
    expect(screen.getByText(`Evaluated ${formatDateTime("2026-10-16T09:20:00Z")}`)).toBeTruthy();
  });

  it("shows cards with a checkbox, the Filters button, and the mobile footer on a phone", async () => {
    setScreenWidth(390);
    await renderWithRows();

    expect(screen.queryByRole("table")).toBeNull();
    const cards = within(screen.getByRole("list", { name: "Candidates evaluated with this version" })).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByRole("checkbox", { name: "Select Tomás Herrera for comparison" })).toBeTruthy();
    expect(within(cards[0]).getByRole("link", { name: "Tomás Herrera" }).getAttribute("href")).toBe(
      "/roles/role-1/candidates/c-7/evaluations/e-7",
    );
    expect(within(cards[0]).getByText("Newer evaluation exists (version 4)")).toBeTruthy();
    expect(within(cards[1]).getByText("Years not estimated")).toBeTruthy();

    const toggle = screen.getByRole("button", { name: "Filters" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeTruthy();
  });
});

function expectOneH1(name: string) {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe(name);
}

describe("VersionDetailsPage: one h1 per state (UI-B10, UI-AC11)", () => {
  it("has only the hidden busy h1 while loading", () => {
    api.getVersion.mockReturnValue(new Promise(() => {}));
    render(page());
    expectOneH1("Loading version");
    expect(screen.getByRole("heading", { level: 1 }).className).toBe("visually-hidden");
  });

  it("has the Page Header's h1 with the role title as context and Current beside it", async () => {
    api.getVersion.mockResolvedValue(versionDetail({ versionNumber: 4, isCurrent: true }));
    await renderVersion("", "4");
    expectOneH1("Version 4");
    const titleLine = screen.getByRole("heading", { level: 1 }).closest("header")!.parentElement!;
    expect(within(titleLine).getByText("Current")).toBeTruthy();
    expect(within(titleLine).getByText("Senior Backend Engineer")).toBeTruthy();
  });

  it("has the card's h1 only when the version fails to load (S6-E15)", async () => {
    api.getVersion.mockRejectedValue(new ApiError("network"));
    render(page());
    await screen.findByRole("alert");
    expectOneH1("Version couldn’t be loaded");
    expect(screen.queryByRole("region", { name: "Criteria" })).toBeNull();
  });

  it("has the card's h1 only on Version not found, with its Back to history button", async () => {
    api.getVersion.mockRejectedValue(new ApiError("not_found"));
    render(page());
    await screen.findByText("This version doesn’t exist, or you don’t have access to this role.");
    expectOneH1("Version not found");
    expect(screen.getByRole("link", { name: "Back to history" }).getAttribute("href")).toBe("/roles/role-1/history");
  });

  it("has the card's h1 only on Role not found, with its Back to roles button", async () => {
    api.listVersions.mockRejectedValue(new ApiError("not_found"));
    render(page());
    await screen.findByText("This role doesn’t exist, or you don’t have access to it.");
    expectOneH1("Role not found");
    expect(screen.getByRole("link", { name: "Back to roles" }).getAttribute("href")).toBe("/roles");
  });

  it("keeps one h1 when the candidates fail, are empty, match nobody, or the filters are invalid", async () => {
    api.listVersionCandidates.mockRejectedValueOnce(new ApiError("network"));
    const failed = await renderVersion();
    await screen.findByText("Candidates couldn’t be loaded");
    expectOneH1("Version 2");
    failed.unmount();

    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([]));
    const empty = await renderVersion();
    await screen.findByText("No candidates were evaluated with this version yet");
    expectOneH1("Version 2");
    empty.unmount();

    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([], { totalCount: 6, matchingCount: 0 }));
    const noMatch = await renderVersion("fit=strong");
    await screen.findByText("No candidates match");
    expectOneH1("Version 2");
    noMatch.unmount();

    await renderVersion("score_min=high");
    await screen.findByText("Fix the filters to see candidates.");
    expectOneH1("Version 2");
  });
});

describe("VersionDetailsPage: no back links (UI-B6, UI-AC7)", () => {
  it("has no back link or breadcrumb in the loaded state", async () => {
    await renderWithRows();
    expect(screen.queryByRole("link", { name: /^Back to/ })).toBeNull();
    expect(screen.queryByRole("navigation", { name: /breadcrumb/i })).toBeNull();
  });
});

describe("VersionDetailsPage: collapsible filters (S6-B21, S6-AC25, S4-AC47, S4-AC48, D-74)", () => {
  it("opens closed, also with valid filters in the address, and the button controls the container", async () => {
    await renderWithRows("fit=possible&sort=score_desc");

    const button = screen.getByRole("button", { name: /^Filters/ });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region", { name: "Filters" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const region = screen.getByRole("region", { name: "Filters" });
    expect(button.getAttribute("aria-controls")).toBe(region.id);
    expect(selectedText("Sort order", within(region))).toBe("Highest score first");

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    const section = document.getElementById(region.id)!.closest("section")!;
    expect(section.hasAttribute("inert")).toBe(true);
    expect(section.getAttribute("aria-hidden")).toBe("true");
  });

  it("sits under the heading of the candidates, before the selection bar and the rows", async () => {
    await renderWithRows();
    const button = candidatesArea().getByRole("button", { name: /^Filters/ });
    const heading = screen.getByRole("heading", { level: 2, name: "Candidates evaluated with this version" });
    expect(heading.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(button.compareDocumentPosition(screen.getByText("Selection bar")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("opens by itself with an invalid value in the address, with no Filters button", async () => {
    await renderVersion("score_min=high");
    const region = await screen.findByRole("region", { name: "Filters" });
    expect(within(region).getByText("Min: Enter a whole number.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
  });

  it("has no Filters button for a version nobody was evaluated with", async () => {
    api.listVersionCandidates.mockResolvedValue(versionCandidatePage([]));
    await renderVersion();
    await screen.findByText("No candidates were evaluated with this version yet");
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
  });

  it("reads Filters · 2 with two filters applied, keeps Clear filters next to it while closed, and moves focus to Filters", async () => {
    await renderWithRows("fit=possible&score_min=60&sort=score_asc");

    const button = screen.getByRole("button", { name: "Filters · 2" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(navigation.router.push).toHaveBeenCalledWith(`${VERSION_PATH}?sort=score_asc`, { scroll: false });
    expect(document.activeElement).toBe(button);

    // While the container is open, its own Clear filters is the only one.
    fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Clear filters" })).toHaveLength(1);
    expect(within(screen.getByRole("region", { name: "Filters" })).getByRole("button", { name: "Clear filters" })).toBeTruthy();
  });

  it("shows no Clear filters next to the button when no filter is applied", async () => {
    await renderWithRows("sort=score_desc");
    expect(screen.getByRole("button", { name: "Filters" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("stays open on Apply with focus on Apply, also once the new address remounts the panel (product owner decision)", async () => {
    const { rerender } = await renderWithRows();
    openFilters();

    chooseOption("Fit label", "Strong match");
    const apply = screen.getByRole("button", { name: "Apply" });
    apply.focus();
    fireEvent.click(apply);
    expect(navigation.router.push).toHaveBeenCalledWith(`${VERSION_PATH}?fit=strong`, { scroll: false });
    expect(screen.getByRole("button", { name: /^Filters/ }).getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(apply);

    navigation.search = "fit=strong";
    rerender(page());
    await screen.findByRole("button", { name: "Filters · 1" });
    expect(screen.getByRole("region", { name: "Filters" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Apply" }));
  });

  it("keeps focus on the container's Clear filters once the new address remounts the panel (S6-B21, NFR-22)", async () => {
    const { rerender } = await renderWithRows("fit=strong&sort=score_asc");
    openFilters();

    const clear = within(screen.getByRole("region", { name: "Filters" })).getByRole("button", { name: "Clear filters" });
    clear.focus();
    fireEvent.click(clear);
    expect(navigation.router.push).toHaveBeenCalledWith(`${VERSION_PATH}?sort=score_asc`, { scroll: false });

    navigation.search = "sort=score_asc";
    rerender(page());
    await screen.findByRole("button", { name: "Filters" });
    const region = screen.getByRole("region", { name: "Filters" });
    expect(document.activeElement).toBe(within(region).getByRole("button", { name: "Clear filters" }));
  });

  it("moves focus to Filters after the Clear filters of No candidates match, whose card goes away (NFR-22)", async () => {
    api.listVersionCandidates.mockResolvedValueOnce(versionCandidatePage([], { matchingCount: 0, totalCount: 6 }));
    const { rerender } = await renderVersion("fit=strong&sort=score_desc");
    const card = (await screen.findByRole("heading", { level: 3, name: "No candidates match" })).parentElement!;

    const clear = within(card).getByRole("button", { name: "Clear filters" });
    clear.focus();
    fireEvent.click(clear);
    navigation.search = "sort=score_desc";
    rerender(page());

    await screen.findByText("Tomás Herrera");
    expect(screen.queryByRole("heading", { name: "No candidates match" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Filters" }));
  });

  it("stays open with an invalid value on Apply", async () => {
    await renderWithRows();
    openFilters();
    fireEvent.change(screen.getAllByLabelText("Max")[0], { target: { value: "120" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("region", { name: "Filters" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Filters/ }).getAttribute("aria-expanded")).toBe("true");
  });

  it("heads the years filter Years · AI estimate (S4-B33)", async () => {
    await renderWithRows();
    openFilters();
    expect(screen.getByRole("group", { name: "Years · AI estimate" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Years of experience · AI estimate" })).toBeNull();
  });
});

describe("VersionDetailsPage: Day 20 review fixes (CR-1, CR-19)", () => {
  it("ignores a list that answers after the page was left: no correction of the address (CR-1, S6-E10)", async () => {
    let answer: (page: unknown) => void = () => {};
    api.listVersionCandidates.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { unmount } = await renderVersion("page=9");
    // The list request starts in a passive effect after the commit that shows the h1, so wait for
    // the request itself, not only for the heading (Day 22: the heading alone raced it under load).
    await waitFor(() => expect(api.listVersionCandidates).toHaveBeenCalledTimes(1));

    unmount();
    await act(async () => answer(versionCandidatePage(twoRows, { page: 2, pageCount: 2, totalCount: 12, matchingCount: 12 })));

    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("announces the list at once after an Apply that changes nothing, and asks for no new address (CR-19)", async () => {
    await renderWithRows("fit=strong");
    openFilters();

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(navigation.router.push).not.toHaveBeenCalled();
    const liveRegion = screen
      .getByRole("region", { name: "Candidates evaluated with this version" })
      .querySelector("[aria-live='polite']") as HTMLElement;
    await waitFor(() => expect(liveRegion.textContent).toMatch(/^\d+ candidates? shown\.$/));
  });
});
