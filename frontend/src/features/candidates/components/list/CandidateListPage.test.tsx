import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import buttonStyles from "@/components/Button.module.css";
import stateStyles from "@/components/StateBlock.module.css";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import {
  COPIED_FEEDBACK_MILLISECONDS,
  LIST_REFRESH_INTERVAL_SECONDS,
  STATUS_REFRESH_INTERVAL_SECONDS,
} from "@/lib/constants";
import {
  candidatePage,
  candidateRow,
  processingRow,
  resetScreenWidth,
  roleContext,
  setScreenWidth,
} from "@/test/candidates";
import { chooseOption, selectTrigger, selectedText } from "@/test/select";
import { CandidateListPage } from "./CandidateListPage";

const LIST_PATH = "/roles/role-1/candidates";

const navigation = vi.hoisted(() => ({
  search: "",
  router: { push: vi.fn(), replace: vi.fn() },
}));
const api = vi.hoisted(() => ({ getRoleContext: vi.fn(), listCandidates: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => LIST_PATH,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("../../api", () => api);

const clipboard = { writeText: vi.fn() };

beforeEach(() => {
  navigation.search = "";
  api.getRoleContext.mockResolvedValue(roleContext());
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
});

afterEach(() => {
  vi.useRealTimers();
  resetScreenWidth();
  Reflect.deleteProperty(document, "visibilityState");
});

const FAST = STATUS_REFRESH_INTERVAL_SECONDS * 1000;
const SLOW = LIST_REFRESH_INTERVAL_SECONDS * 1000;
const INDICATOR = "Updating automatically";

// The browser hides or shows the tab: the state changes, then the event fires.
function setTabVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function page() {
  return (
    <ToastStackProvider>
      <CandidateListPage roleId="role-1" />
    </ToastStackProvider>
  );
}

function renderList(search = "") {
  navigation.search = search;
  return render(page());
}

// The router changed the address: show the page for it, as Next.js would.
function navigateTo(rerender: (ui: React.ReactElement) => void, address: string) {
  navigation.search = address.split("?")[1] ?? "";
  rerender(page());
}

async function flushWithFakeTimers() {
  await act(() => vi.advanceTimersByTimeAsync(0));
}

// The filter container is closed when the page opens (S4-B32).
function openFilters() {
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
}

// The shared state block around a heading (D-87).
function stateBlockOf(heading: HTMLElement): HTMLElement {
  const block = heading.closest("section");
  if (block === null) throw new Error("The heading is not inside a state block");
  return block;
}

// Exactly one h1 in the state, with this name (UI-B10, UI-AC11).
function expectOneH1(name: string) {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe(name);
}

const threeRows = [
  candidateRow({ id: "c-1", name: "Mei Tanaka" }),
  processingRow({ id: "c-2", name: "Jonah Whitfield" }),
  candidateRow({ id: "c-3", name: "Sofia Lindqvist", status: "failed", score: null, fitLabel: null, estimatedYears: null }),
];

describe("CandidateListPage states", () => {
  it("shows skeleton rows while loading", () => {
    api.listCandidates.mockReturnValue(new Promise(() => {}));
    renderList();
    expect(screen.getByRole("heading", { level: 1, name: "Loading candidates" }).getAttribute("aria-busy")).toBe("true");
  });

  it("shows each row with name, email, date, status, and the evaluation values (S4-AC2, S4-B2, S4-B16)", async () => {
    api.listCandidates.mockResolvedValue(
      candidatePage([...threeRows, candidateRow({ id: "c-4", name: "Amélie Durand", score: 63, fitLabel: "possible", estimatedYears: null })]),
    );
    renderList();

    expect(await screen.findByRole("heading", { level: 1, name: "Candidates" })).toBeTruthy();
    expect(screen.getByText("4 candidates")).toBeTruthy();
    const rows = screen.getAllByRole("row").slice(1);
    const [mei, jonah, sofia, amelie] = rows.map((row) => within(row));

    expect(mei.getByRole("link", { name: "Mei Tanaka" }).getAttribute("href")).toBe(`${LIST_PATH}/c-1`);
    expect(mei.getByText("mei.tanaka@example.com")).toBeTruthy();
    expect(mei.getByText("20 Oct 2026")).toBeTruthy();
    expect(mei.getByText("Evaluated")).toBeTruthy();
    expect(mei.getByText("86")).toBeTruthy();
    expect(mei.getByText("Strong match")).toBeTruthy();
    expect(mei.getByText("10 years")).toBeTruthy();
    expect(mei.getByText("AI estimate")).toBeTruthy();

    expect(jonah.getByText("Processing")).toBeTruthy();
    expect(jonah.getByRole("img", { name: "Score pending" })).toBeTruthy();
    expect(jonah.getByText("No fit label")).toBeTruthy();

    expect(sofia.getByText("Failed")).toBeTruthy();
    expect(sofia.getByText("No score")).toBeTruthy();
    expect(sofia.getByText("No estimate")).toBeTruthy();

    expect(amelie.getByText("Possible match")).toBeTruthy();
    expect(amelie.getByText("Not estimated")).toBeTruthy();
  });

  it("shows a name with HTML as plain text (S4-E10)", async () => {
    const name = '<img src=x onerror="alert(1)">';
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow({ name })]));
    const { container } = renderList();

    expect(await screen.findByRole("link", { name })).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows the empty state with the public link and Copy when the role accepts applications (S4-E1, S4-AC14)", async () => {
    clipboard.writeText.mockResolvedValue(undefined);
    api.listCandidates.mockResolvedValue(candidatePage([]));
    renderList();

    expect(await screen.findByRole("heading", { name: "No candidates yet" })).toBeTruthy();
    const link = `${window.location.origin}/apply/k7Q2mX9pR4`;
    expect(screen.getByText(link)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Filter and sort" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
    expect(clipboard.writeText).toHaveBeenCalledWith(link);
  });

  it("shows the applications-off empty state with no link to copy (S4-E1)", async () => {
    api.getRoleContext.mockResolvedValue(roleContext({ acceptingApplications: false }));
    api.listCandidates.mockResolvedValue(candidatePage([]));
    renderList();

    expect(await screen.findByText(/Applications are turned off for this role/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to role page" }).getAttribute("href")).toBe("/roles/role-1");
    expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
  });

  it("shows No candidates match, distinct from the empty state, and Clear filters keeps the sort (S4-E14, S4-AC23, S4-B22)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([], { totalCount: 12, matchingCount: 0 }));
    renderList("fit=strong&score_min=90&sort=score_desc&page=2");

    expect(await screen.findByRole("heading", { name: "No candidates match" })).toBeTruthy();
    expect(screen.getByText(/None of the 12 candidates match these filters/)).toBeTruthy();
    expect(screen.queryByText("No candidates yet")).toBeNull();

    fireEvent.click(within(screen.getByRole("heading", { name: "No candidates match" }).parentElement!).getByRole("button", { name: "Clear filters" }));
    expect(navigation.router.push).toHaveBeenCalledWith(`${LIST_PATH}?sort=score_desc`, { scroll: false });
  });

  it("shows the error state and loads again on Try again", async () => {
    api.listCandidates.mockRejectedValueOnce(new ApiError("network"));
    renderList();

    expect(await screen.findByRole("heading", { name: "Candidates couldn’t be loaded" })).toBeTruthy();
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Mei Tanaka" })).toBeTruthy();
  });

  it("shows Role not found for a missing or someone else's role (S4-AC8)", async () => {
    api.getRoleContext.mockRejectedValue(new ApiError("not_found"));
    api.listCandidates.mockRejectedValue(new ApiError("not_found"));
    renderList();

    expect(await screen.findByRole("heading", { level: 1, name: "Role not found" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to roles" }).getAttribute("href")).toBe("/roles");
  });

  it.each([
    ["the error", () => api.listCandidates.mockRejectedValueOnce(new ApiError("network")), "Candidates couldn’t be loaded", "Try again", "button"],
    ["the empty state", () => api.listCandidates.mockResolvedValue(candidatePage([])), "No candidates yet", "Copy link", "button"],
    [
      "the applications-off empty state",
      () => {
        api.getRoleContext.mockResolvedValue(roleContext({ acceptingApplications: false }));
        api.listCandidates.mockResolvedValue(candidatePage([]));
      },
      "No candidates yet",
      "Go to role page",
      "link",
    ],
  ] as const)("draws %s as an area-level block: h2 and a Primary button (D-87)", async (_, arrange, title, action, role) => {
    arrange();
    renderList();

    const heading = await screen.findByRole("heading", { level: 2, name: title });
    const block = within(stateBlockOf(heading));
    expect(stateBlockOf(heading).classList.contains(stateStyles.area)).toBe(true);
    expect(block.getByRole(role, { name: action }).classList.contains(buttonStyles.primary)).toBe(true);
  });

  it("gives No candidates match a Secondary Clear filters, because the filter row already shows it (D-87)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([], { totalCount: 12, matchingCount: 0 }));
    renderList("fit=strong");

    const heading = await screen.findByRole("heading", { level: 2, name: "No candidates match" });
    expect(stateBlockOf(heading).classList.contains(stateStyles.area)).toBe(true);
    const clear = within(stateBlockOf(heading)).getByRole("button", { name: "Clear filters" });
    expect(clear.classList.contains(buttonStyles.secondary)).toBe(true);
    expect(clear.classList.contains(buttonStyles.primary)).toBe(false);
  });

  it("draws Role not found as the page-level block with a Primary Back to roles (D-87)", async () => {
    api.getRoleContext.mockRejectedValue(new ApiError("not_found"));
    api.listCandidates.mockRejectedValue(new ApiError("not_found"));
    renderList();

    const heading = await screen.findByRole("heading", { level: 1, name: "Role not found" });
    expect(stateBlockOf(heading).classList.contains(stateStyles.page)).toBe(true);
    expect(screen.getByRole("link", { name: "Back to roles" }).classList.contains(buttonStyles.primary)).toBe(true);
  });

  it("shows cards and a Filters toggle on mobile (390)", async () => {
    setScreenWidth(390);
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList("status=evaluated&sort=score_asc");

    const cards = await screen.findByRole("list", { name: "Candidates" });
    expect(within(cards).getByRole("link").getAttribute("href")).toBe(`${LIST_PATH}/cand-1?status=evaluated&sort=score_asc`);
    expect(screen.queryByRole("table")).toBeNull();
    const toggle = screen.getByRole("button", { name: /Filters/ });
    expect(toggle.textContent).toBe("Filters · 1");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByLabelText("Status")).toBeTruthy();
  });

  it("folds the date under the name on tablet (834)", async () => {
    setScreenWidth(834);
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();

    await screen.findByRole("link", { name: "Mei Tanaka" });
    expect(screen.queryByRole("columnheader", { name: "Applied" })).toBeNull();
    expect(screen.getByText("Applied 20 Oct 2026")).toBeTruthy();
  });
});

describe("filters, sort, and page in the address (S4-B18, S4-B22, S4-AC21, S4-AC28)", () => {
  it("loads the list with the filters, sort, and page of the address and links rows with it", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()], { page: 2, pageCount: 2, matchingCount: 11, totalCount: 30 }));
    renderList("status=evaluated&score_min=60&sort=score_desc&page=2");

    const link = await screen.findByRole("link", { name: "Mei Tanaka" });
    expect(api.listCandidates).toHaveBeenCalledWith("role-1", {
      filters: { status: "evaluated", fit: "all", scoreMin: "60", scoreMax: "", yearsMin: "", yearsMax: "" },
      sort: "score_desc",
      page: 2,
    });
    expect(link.getAttribute("href")).toBe(`${LIST_PATH}/cand-1?status=evaluated&score_min=60&sort=score_desc&page=2`);
    expect(selectedText("Status")).toBe("Evaluated");
    expect(selectedText("Sort order")).toBe("Highest score first");
    expect(screen.getByRole("navigation", { name: "Pagination" }).textContent).toContain("Showing page 2 of 2 · 11 of 30 candidates match");
  });

  it("applies filters and sort on Apply and returns to page 1", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList("page=3");
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    chooseOption("Fit label", "Possible match");
    fireEvent.change(screen.getAllByLabelText("Min")[0], { target: { value: "50" } });
    fireEvent.change(screen.getAllByLabelText("Max")[1], { target: { value: "8" } });
    chooseOption("Sort order", "Lowest score first");
    expect(navigation.router.push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(navigation.router.push).toHaveBeenCalledWith(`${LIST_PATH}?fit=possible&score_min=50&years_max=8&sort=score_asc`, {
      scroll: false,
    });
  });

  it("goes to the next page with the same filters and sort, and back", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()], { pageCount: 2, totalCount: 12, matchingCount: 12 }));
    const { rerender } = renderList("sort=score_desc");
    await screen.findByRole("link", { name: "Mei Tanaka" });

    expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(navigation.router.push).toHaveBeenLastCalledWith(`${LIST_PATH}?sort=score_desc&page=2`, { scroll: false });

    api.listCandidates.mockResolvedValue(candidatePage([candidateRow({ name: "Oliver Grant" })], { page: 2, pageCount: 2 }));
    navigateTo(rerender, `${LIST_PATH}?sort=score_desc&page=2`);
    expect(await screen.findByRole("link", { name: "Oliver Grant" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the page the backend shows when the address asks beyond the last (S4-E15, S4-E16)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()], { page: 3, pageCount: 3 }));
    const { rerender } = renderList("fit=weak&page=4");
    await screen.findByRole("link", { name: "Mei Tanaka" });

    expect(navigation.router.replace).toHaveBeenCalledWith(`${LIST_PATH}?fit=weak&page=3`, { scroll: false });
    navigateTo(rerender, `${LIST_PATH}?fit=weak&page=3`);
    expect(api.listCandidates).toHaveBeenCalledTimes(1);
  });

  it("rewrites an address with an unknown sort or a bad page to the defaults (S4-E16)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList("sort=name&page=abc&status=failed");
    await screen.findByRole("link", { name: "Mei Tanaka" });

    expect(navigation.router.replace).toHaveBeenCalledWith(`${LIST_PATH}?status=failed`, { scroll: false });
    expect(api.listCandidates.mock.calls[0][1]).toMatchObject({ sort: "newest", page: 1 });
  });
});

describe("filter validation in the panel (S4-B17, S4-AC22)", () => {
  it("rejects invalid input inline, links each message, moves focus, and does not change the list", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();
    const [scoreMin, yearsMin] = screen.getAllByLabelText("Min");
    const [scoreMax] = screen.getAllByLabelText("Max");

    fireEvent.change(scoreMin, { target: { value: "4.5" } });
    fireEvent.change(scoreMax, { target: { value: "120" } });
    fireEvent.change(yearsMin, { target: { value: "75" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(navigation.router.push).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(scoreMin);
    expect(scoreMin.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(scoreMin.getAttribute("aria-describedby")!)?.textContent).toBe("Min: Enter a whole number.");
    expect(document.getElementById(scoreMax.getAttribute("aria-describedby")!)?.textContent).toBe("Max: Enter a score from 0 to 100.");
    expect(document.getElementById(yearsMin.getAttribute("aria-describedby")!)?.textContent).toBe("Min: Enter years from 0 to 60.");
    expect(screen.getByText("3 filters need a fix before they can be applied.")).toBeTruthy();
    expect(api.listCandidates).toHaveBeenCalledTimes(1);
  });

  it("shows minimum above maximum on the minimum field, and follows the typing after Apply", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();
    const [scoreMin] = screen.getAllByLabelText("Min");
    const [scoreMax] = screen.getAllByLabelText("Max");

    fireEvent.change(scoreMin, { target: { value: "80" } });
    fireEvent.change(scoreMax, { target: { value: "60" } });
    expect(screen.queryByText(/Minimum must not be more than maximum/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByText("Min: Minimum must not be more than maximum.")).toBeTruthy();
    expect(screen.getByText("1 filter needs a fix before it can be applied.")).toBeTruthy();

    fireEvent.change(scoreMax, { target: { value: "90" } });
    expect(screen.queryByText(/Minimum must not be more than maximum/)).toBeNull();
    expect(scoreMin.getAttribute("aria-invalid")).toBeNull();
  });

  it("shows invalid filters from the address with their messages and asks for no list", async () => {
    renderList("score_min=abc&years_min=10&years_max=5");

    expect(await screen.findByText("Min: Enter a whole number.")).toBeTruthy();
    expect(screen.getByText("Min: Minimum must not be more than maximum.")).toBeTruthy();
    expect(api.listCandidates).not.toHaveBeenCalled();
    expect(screen.queryByRole("table")).toBeNull();
    // Design frame L12: one line instead of the list, and no Refresh.
    expect(screen.getByText("Fix the filters to see candidates.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Refresh" })).toBeNull();
  });

  it("shows no Fix the filters line when the filters are valid", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList("score_min=50");

    expect(await screen.findByRole("table")).toBeTruthy();
    expect(screen.queryByText("Fix the filters to see candidates.")).toBeNull();
  });

  it("maps the backend's rule codes to the messages when the two sides disagree", async () => {
    api.listCandidates.mockRejectedValue(new ApiError("validation_failed", [{ field: "years_max", rule: "out_of_range" }]));
    renderList("years_max=7");

    expect(await screen.findByText("Max: Enter years from 0 to 60.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Candidates couldn’t be loaded" })).toBeNull();
  });
});

describe("a candidate whose re-evaluation is running (S4-B15, design frame L11)", () => {
  // The real list answer for a re-evaluating candidate: status processing, and score, fit label,
  // and years empty although an earlier evaluation exists (Stage A, candidates/queries.py).
  const reEvaluatingRow = candidateRow({ status: "processing", score: null, fitLabel: null, estimatedYears: null });

  // The table on desktop and tablet, the cards on mobile.
  function rows(): HTMLElement {
    return screen.queryByRole("table") ?? screen.getByRole("list", { name: "Candidates" });
  }

  it.each([
    ["desktop", 1280],
    ["mobile", 390],
  ])("shows the row as Processing with score and fit hidden (%s)", async (_layout, width) => {
    setScreenWidth(width);
    api.listCandidates.mockResolvedValue(candidatePage([reEvaluatingRow]));
    renderList();

    expect(await screen.findByText("Mei Tanaka")).toBeTruthy();
    expect(within(rows()).getByText("Processing")).toBeTruthy();
    expect(within(rows()).getByRole("img", { name: "Score pending" })).toBeTruthy();
    expect(within(rows()).queryByText("86")).toBeNull();
    expect(within(rows()).queryByText("Strong match")).toBeNull();
    expect(within(rows()).queryByText("10 years")).toBeNull();
    expect(screen.getByText(INDICATOR)).toBeTruthy();
  });

  it("shows the new score once the re-evaluation is done", async () => {
    vi.useFakeTimers();
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([reEvaluatingRow]))
      .mockResolvedValue(candidatePage([candidateRow({ score: 91, fitLabel: "strong", estimatedYears: 11 })]));
    renderList();
    await flushWithFakeTimers();
    expect(within(rows()).getByText("Processing")).toBeTruthy();

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(within(rows()).getByText("91")).toBeTruthy();
    expect(within(rows()).queryByText("Processing")).toBeNull();
  });
});

describe("automatic and manual refresh (S4-B6, S4-B19, S4-E13, S4-AC3, S4-AC4)", () => {
  it("refreshes every STATUS_REFRESH_INTERVAL_SECONDS while a row is processing, then every LIST_REFRESH_INTERVAL_SECONDS (S4-AC4, S4-AC42)", async () => {
    vi.useFakeTimers();
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([processingRow()]))
      .mockResolvedValueOnce(candidatePage([processingRow()]))
      .mockResolvedValue(candidatePage([processingRow({ status: "evaluated", score: 72, fitLabel: "possible", estimatedYears: 6 })]));
    renderList("sort=score_desc&page=1");
    await flushWithFakeTimers();
    expect(screen.getByText(INDICATOR)).toBeTruthy();

    await act(() => vi.advanceTimersByTimeAsync(FAST - 100));
    expect(api.listCandidates).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(api.listCandidates).toHaveBeenCalledTimes(2);
    expect(api.listCandidates.mock.calls[1][1]).toMatchObject({ sort: "score_desc", page: 1 });

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(api.listCandidates).toHaveBeenCalledTimes(3);
    expect(within(screen.getByRole("table")).getByText("Evaluated")).toBeTruthy();
    expect(within(screen.getByRole("table")).getByText("72")).toBeTruthy();
    // No row is processing now: the slow interval, and the indicator stays.
    expect(screen.getByText(INDICATOR)).toBeTruthy();

    await act(() => vi.advanceTimersByTimeAsync(SLOW - 100));
    expect(api.listCandidates).toHaveBeenCalledTimes(3);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(api.listCandidates).toHaveBeenCalledTimes(4);
  });

  it("keeps the last list on a failed refresh, says so, and retries", async () => {
    vi.useFakeTimers();
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([processingRow()]))
      .mockRejectedValueOnce(new ApiError("network"))
      .mockResolvedValue(candidatePage([processingRow({ status: "failed" })]));
    renderList();
    await flushWithFakeTimers();

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByRole("alert").textContent).toContain("Could not refresh. The list may be out of date.");
    expect(screen.getByText("Jonah Whitfield")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flushWithFakeTimers();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(within(screen.getByRole("table")).getByText("Failed")).toBeTruthy();
  });

  it("refreshes by hand, says Refreshing… meanwhile, and announces the update", async () => {
    vi.useFakeTimers();
    let finishRefresh: (value: unknown) => void = () => {};
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([candidateRow()]))
      .mockReturnValueOnce(new Promise((resolve) => (finishRefresh = resolve)));
    renderList();
    await flushWithFakeTimers();

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(screen.getByRole("button", { name: "Refreshing…" })).toBeTruthy();
    finishRefresh(candidatePage([candidateRow({ name: "Mei Tanaka-Ito" })]));
    // The announcement is filled on the next animation frame.
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(screen.getByText("Mei Tanaka-Ito")).toBeTruthy();
    expect(screen.getByText("List updated.")).toBeTruthy();
  });

  it("tries again on the next tick after a failed automatic refresh, and the message goes (S4-E13)", async () => {
    vi.useFakeTimers();
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([candidateRow()]))
      .mockRejectedValueOnce(new ApiError("network"))
      .mockResolvedValue(candidatePage([candidateRow({ score: 91 })]));
    renderList();
    await flushWithFakeTimers();

    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    expect(screen.getByRole("alert").textContent).toContain("Could not refresh.");
    expect(within(screen.getByRole("table")).getByText("86")).toBeTruthy();
    // The indicator stays next to the message: the next tick tries again.
    expect(screen.getByText(INDICATOR)).toBeTruthy();

    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    expect(api.listCandidates).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(within(screen.getByRole("table")).getByText("91")).toBeTruthy();
  });

  it("shows Role not found when the role was deleted during a refresh (S4-E9)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValueOnce(candidatePage([processingRow()])).mockRejectedValue(new ApiError("not_found"));
    renderList();
    await flushWithFakeTimers();

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByRole("heading", { level: 1, name: "Role not found" })).toBeTruthy();
  });
});

describe("refresh while the tab is visible (S4-B6, S4-B27 to S4-B29, S4-AC40 to S4-AC44, S4-E24)", () => {
  it("refreshes every LIST_REFRESH_INTERVAL_SECONDS with no processing row, and a new candidate appears (S4-AC40)", async () => {
    vi.useFakeTimers();
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([candidateRow()]))
      .mockResolvedValue(candidatePage([candidateRow({ id: "c-new", name: "Ada Brooks" }), candidateRow()]));
    renderList("sort=score_desc&page=1");
    await flushWithFakeTimers();

    await act(() => vi.advanceTimersByTimeAsync(SLOW - 100));
    expect(api.listCandidates).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(api.listCandidates).toHaveBeenCalledTimes(2);
    expect(api.listCandidates.mock.calls[1][1]).toMatchObject({ sort: "score_desc", page: 1 });
    expect(screen.getByText("Ada Brooks")).toBeTruthy();
    expect(screen.getByText("2 candidates")).toBeTruthy();
  });

  it("shows no skeleton and announces nothing on a background refresh (S4-B28, S4-AC43)", async () => {
    vi.useFakeTimers();
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([candidateRow()]))
      .mockResolvedValue(candidatePage([candidateRow(), candidateRow({ id: "c-2", name: "Ada Brooks" })]));
    const { container } = renderList();
    await flushWithFakeTimers();
    const liveRegion = container.querySelector("[aria-live='polite']") as HTMLElement;

    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(screen.getByText("Ada Brooks")).toBeTruthy();
    expect(container.querySelector("[aria-busy='true']")).toBeNull();
    expect(container.querySelector(".tl-skeleton")).toBeNull();
    expect(liveRegion.textContent).toBe("");
  });

  it("also refreshes the empty state, so the first application appears", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValueOnce(candidatePage([])).mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await flushWithFakeTimers();
    expect(screen.getByRole("heading", { name: "No candidates yet" })).toBeTruthy();
    // No Refresh group in the empty state, so no indicator either.
    expect(screen.queryByText(INDICATOR)).toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    expect(screen.getByText("Mei Tanaka")).toBeTruthy();
    expect(screen.getByText(INDICATOR)).toBeTruthy();
  });

  it("does not refresh while the filters in the address are invalid", async () => {
    vi.useFakeTimers();
    renderList("score_min=abc");
    await flushWithFakeTimers();

    await act(() => vi.advanceTimersByTimeAsync(SLOW * 3));
    expect(api.listCandidates).not.toHaveBeenCalled();
    expect(screen.queryByText(INDICATOR)).toBeNull();
  });

  it("does not refresh in a hidden tab, and refreshes once when it is shown again (S4-AC41)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await flushWithFakeTimers();

    setTabVisibility("hidden");
    expect(screen.queryByText(INDICATOR)).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(SLOW * 3));
    expect(api.listCandidates).toHaveBeenCalledTimes(1);

    setTabVisibility("visible");
    await flushWithFakeTimers();
    expect(api.listCandidates).toHaveBeenCalledTimes(2);
    expect(screen.getByText(INDICATOR)).toBeTruthy();

    // Then the slow interval again, counted from that refresh.
    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    expect(api.listCandidates).toHaveBeenCalledTimes(3);
  });

  it("refreshes once when the window gets focus again (S4-B27)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await flushWithFakeTimers();

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await flushWithFakeTimers();
    expect(api.listCandidates).toHaveBeenCalledTimes(2);
  });

  it("refreshes once, not twice, when the tab is shown and the window gets focus together (S4-E24)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await flushWithFakeTimers();
    setTabVisibility("hidden");

    setTabVisibility("visible");
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await flushWithFakeTimers();
    expect(api.listCandidates).toHaveBeenCalledTimes(2);
  });

  it("keeps one timer after changes of the address (S4-AC42)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockImplementation(async (_roleId: string, query: { page: number }) =>
      candidatePage([candidateRow()], { page: query.page, pageCount: 3, matchingCount: 25, totalCount: 25 }),
    );
    const { rerender } = renderList();
    await flushWithFakeTimers();

    for (const address of ["?page=2", "?sort=score_asc", "?status=evaluated&sort=score_asc", "?status=evaluated&sort=score_asc&page=3"]) {
      navigateTo(rerender, `${LIST_PATH}${address}`);
      await flushWithFakeTimers();
    }
    const afterChanges = api.listCandidates.mock.calls.length;

    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    expect(api.listCandidates).toHaveBeenCalledTimes(afterChanges + 1);
    expect(api.listCandidates.mock.calls[afterChanges][1]).toMatchObject({ page: 3, filters: { status: "evaluated" } });
  });

  it("keeps filter values typed but not applied across a refresh, also when it moves to another page (S4-B28, S4-AC43)", async () => {
    vi.useFakeTimers();
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([candidateRow()], { page: 2, pageCount: 2, matchingCount: 11, totalCount: 11 }))
      .mockResolvedValue(candidatePage([candidateRow()], { page: 1, pageCount: 1, matchingCount: 10, totalCount: 10 }));
    const { rerender } = renderList("page=2");
    await flushWithFakeTimers();
    fireEvent.change(screen.getAllByLabelText("Min")[0], { target: { value: "70" } });

    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    // The backend gave page 1, because the second page is gone: the address follows (S4-E15).
    expect(navigation.router.replace).toHaveBeenCalledWith(LIST_PATH, { scroll: false });
    navigateTo(rerender, LIST_PATH);
    await flushWithFakeTimers();
    expect((screen.getAllByLabelText("Min")[0] as HTMLInputElement).value).toBe("70");
  });

  it("shows the indicator with no processing row, with its new text, and never announces it (S4-B29, S4-AC44)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await flushWithFakeTimers();

    const indicator = screen.getByText(INDICATOR);
    expect(indicator.textContent).toBe(INDICATOR);
    expect(screen.queryByText(/while candidates are processing/)).toBeNull();
    expect(indicator.closest("[aria-live], [role='status'], [role='alert']")).toBeNull();
  });
});

describe("the page header and one h1 in every state (UI-B6, UI-B10, UI-AC7, UI-AC11)", () => {
  it("shows Candidates as the one h1 with the role title as the context line, and no back link", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();

    await screen.findByRole("link", { name: "Mei Tanaka" });
    expectOneH1("Candidates");
    // The context line sits just above the h1 (Page Header "context" variant).
    expect(screen.getByRole("heading", { level: 1 }).previousElementSibling?.textContent).toBe("Senior Backend Engineer");
    expect(screen.queryByRole("link", { name: /^Back to/ })).toBeNull();
    expect(screen.queryByRole("navigation", { name: /breadcrumb/i })).toBeNull();
  });

  it("has only the hidden busy h1 while loading, beside the skeleton", () => {
    api.listCandidates.mockReturnValue(new Promise(() => {}));
    const { container } = renderList();

    expectOneH1("Loading candidates");
    expect(screen.getByRole("heading", { level: 1 }).className).toContain("visually-hidden");
    expect(container.querySelectorAll(".tl-skeleton").length).toBeGreaterThan(0);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
  });

  it("keeps the Page Header without the role title in the error state", async () => {
    api.getRoleContext.mockRejectedValue(new ApiError("network"));
    api.listCandidates.mockRejectedValue(new ApiError("network"));
    renderList();

    expect(await screen.findByRole("heading", { level: 2, name: "Candidates couldn’t be loaded" })).toBeTruthy();
    expectOneH1("Candidates");
    expect(screen.queryByText("Senior Backend Engineer")).toBeNull();
  });

  it("has the card's h1 only on Role not found", async () => {
    api.getRoleContext.mockRejectedValue(new ApiError("not_found"));
    api.listCandidates.mockRejectedValue(new ApiError("not_found"));
    renderList();

    await screen.findByText("This role doesn’t exist, or you don’t have access to it.");
    expectOneH1("Role not found");
  });

  it("shows the empty state under the Page Header, with no Filters button (S4-E1)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([]));
    renderList();

    expect(await screen.findByRole("heading", { level: 2, name: "No candidates yet" })).toBeTruthy();
    expectOneH1("Candidates");
    expect(screen.getByText("0 candidates")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
  });

  it("shows No candidates match under the Page Header, with the Filters button (S4-E14)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([], { totalCount: 12, matchingCount: 0 }));
    renderList("fit=strong&score_min=90");

    expect(await screen.findByRole("heading", { level: 2, name: "No candidates match" })).toBeTruthy();
    expectOneH1("Candidates");
    expect(screen.getByRole("button", { name: "Filters · 2" })).toBeTruthy();
  });

  it("has one h1 while the filters in the address are invalid", async () => {
    renderList("score_min=abc");

    await screen.findByText("Fix the filters to see candidates.");
    expectOneH1("Candidates");
  });
});

describe("collapsible filters (S4-B32, S4-B33, S4-AC47 to S4-AC49, D-74)", () => {
  it("opens closed, also with valid filters in the address, and the button controls the container", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList("status=evaluated&sort=score_desc");
    await screen.findByRole("link", { name: "Mei Tanaka" });

    const button = screen.getByRole("button", { name: /^Filters/ });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region", { name: "Filters" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const region = screen.getByRole("region", { name: "Filters" });
    expect(button.getAttribute("aria-controls")).toBe(region.id);
    expect(within(region).getByRole("button", { name: "Apply" })).toBeTruthy();
    // The sort stays reachable inside the container.
    expect(selectedText("Sort order", within(region))).toBe("Highest score first");

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region", { name: "Filters" })).toBeNull();
    // Closed, it stays mounted (typed values survive, S4-B28) but is inert and hidden from
    // screen readers; CSS also hides it once it has folded away.
    const section = document.getElementById(region.id)!.closest("section")!;
    expect(section.hasAttribute("inert")).toBe(true);
    expect(section.getAttribute("aria-hidden")).toBe("true");
  });

  it("closes an open Status list when the container closes, because the list is outside it (UI-B12)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    fireEvent.click(selectTrigger("Status"));
    expect(screen.getByRole("listbox", { name: "Status" })).toBeTruthy();
    openFilters();
    expect(screen.queryByRole("listbox")).toBeNull();
    openFilters();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(selectTrigger("Status").getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps a chosen value and a typed value after the container is closed and opened again (S4-B28)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    chooseOption("Status", "Processing");
    openFilters();
    openFilters();
    expect(selectedText("Status")).toBe("Processing");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(navigation.router.push).toHaveBeenCalledWith(`${LIST_PATH}?status=processing`, { scroll: false });
  });

  it("keeps a value typed in the container after it is closed and opened again (S4-B28)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    fireEvent.change(screen.getAllByLabelText("Min")[0], { target: { value: "70" } });
    openFilters();
    openFilters();
    expect((screen.getAllByLabelText("Min")[0] as HTMLInputElement).value).toBe("70");
    expect(screen.getByRole("region", { name: "Filters" }).closest("section")!.hasAttribute("inert")).toBe(false);
  });

  it("shows no count row while the filters in the address are invalid: no count, no Filters, no Refresh (S4-B6, S4-B17)", async () => {
    renderList("score_min=abc");
    await screen.findByText("Fix the filters to see candidates.");

    expect(screen.queryByText(/candidates$/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Refresh" })).toBeNull();
    expect(screen.queryByText("Updating automatically")).toBeNull();
  });

  it("opens by itself with an invalid value in the address, with the inline message shown", async () => {
    renderList("score_min=abc");

    const region = await screen.findByRole("region", { name: "Filters" });
    expect(within(region).getByText("Min: Enter a whole number.")).toBeTruthy();
    // The design shows no Filters button while no list is shown.
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
  });

  it("reads Filters · 2 with two filters applied and keeps Clear filters next to it while closed", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList("status=evaluated&score_min=60&sort=score_asc");
    await screen.findByRole("link", { name: "Mei Tanaka" });

    const button = screen.getByRole("button", { name: "Filters · 2" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(navigation.router.push).toHaveBeenCalledWith(`${LIST_PATH}?sort=score_asc`, { scroll: false });
    expect(document.activeElement).toBe(button);

    // While the container is open, its own Clear filters is the only one.
    fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Clear filters" })).toHaveLength(1);
    expect(within(screen.getByRole("region", { name: "Filters" })).getByRole("button", { name: "Clear filters" })).toBeTruthy();
  });

  it("shows no Clear filters next to the button when no filter is applied", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList("sort=score_desc");
    await screen.findByRole("link", { name: "Mei Tanaka" });

    expect(screen.getByRole("button", { name: "Filters" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("stays open on Apply with focus on Apply, also once the new address remounts the panel (product owner decision)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    const { rerender } = renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    chooseOption("Status", "Failed");
    const apply = screen.getByRole("button", { name: "Apply" });
    apply.focus();
    fireEvent.click(apply);
    expect(navigation.router.push).toHaveBeenCalledWith(`${LIST_PATH}?status=failed`, { scroll: false });
    const button = screen.getByRole("button", { name: /^Filters/ });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(apply);

    navigateTo(rerender, `${LIST_PATH}?status=failed`);
    await screen.findByRole("button", { name: "Filters · 1" });
    expect(screen.getByRole("region", { name: "Filters" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Apply" }));
  });

  it("keeps focus on the container's Clear filters once the new address remounts the panel (S4-B32, NFR-22)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    const { rerender } = renderList("status=failed&sort=score_asc");
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    const clear = within(screen.getByRole("region", { name: "Filters" })).getByRole("button", { name: "Clear filters" });
    clear.focus();
    fireEvent.click(clear);
    expect(navigation.router.push).toHaveBeenCalledWith(`${LIST_PATH}?sort=score_asc`, { scroll: false });

    navigateTo(rerender, `${LIST_PATH}?sort=score_asc`);
    await screen.findByRole("button", { name: "Filters" });
    const region = screen.getByRole("region", { name: "Filters" });
    expect(document.activeElement).toBe(within(region).getByRole("button", { name: "Clear filters" }));
  });

  it("moves focus to Filters after the Clear filters of No candidates match, whose card goes away (NFR-22)", async () => {
    api.listCandidates.mockResolvedValueOnce(candidatePage([], { totalCount: 12, matchingCount: 0 }));
    const { rerender } = renderList("fit=strong&sort=score_desc");
    const card = (await screen.findByRole("heading", { name: "No candidates match" })).parentElement!;

    const clear = within(card).getByRole("button", { name: "Clear filters" });
    clear.focus();
    fireEvent.click(clear);
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    navigateTo(rerender, `${LIST_PATH}?sort=score_desc`);

    await screen.findByRole("link", { name: "Mei Tanaka" });
    expect(screen.queryByRole("heading", { name: "No candidates match" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Filters" }));
  });

  it("stays open with an invalid value on Apply", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    fireEvent.change(screen.getAllByLabelText("Max")[0], { target: { value: "120" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("region", { name: "Filters" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Filters/ }).getAttribute("aria-expanded")).toBe("true");
  });

  it("heads the years filter Years · AI estimate (S4-AC49)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();

    expect(screen.getByRole("group", { name: "Years · AI estimate" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Years of experience · AI estimate" })).toBeNull();
  });

  it("puts the Filters button in the count row on mobile and opens the same container (360)", async () => {
    setScreenWidth(360);
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("list", { name: "Candidates" });

    const buttons = screen.getAllByRole("button", { name: /^Filters/ });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(screen.getByRole("region", { name: "Filters" })).toBeTruthy();
  });
});

describe("rows open the candidate through one stretched link (design: the whole row opens it)", () => {
  it("has exactly one link per row, with the candidate's name, and no other control in the row", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow(), processingRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });

    for (const row of screen.getAllByRole("row").slice(1)) {
      const links = within(row).getAllByRole("link");
      expect(links).toHaveLength(1);
      expect(within(row).queryByRole("button")).toBeNull();
      expect(row.getAttribute("onclick")).toBeNull();
    }
    expect(screen.getAllByRole("row")[1].querySelectorAll("a")[0].textContent).toBe("Mei Tanaka");
  });
});

describe("Day 20 review fixes (CR-1, CR-3, CR-10, CR-18, CR-19)", () => {
  // The page's own polite region: the first one in the page, before the filter panel's.
  function pageLiveRegion(container: HTMLElement): HTMLElement {
    return container.querySelector("[aria-live='polite']") as HTMLElement;
  }

  function filterLiveRegion(): HTMLElement {
    return screen.getByRole("region", { name: "Filters" }).querySelector("[aria-live='polite']") as HTMLElement;
  }

  it("ignores an answer that arrives after the page was left: no correction of the address (CR-1, S4-E15)", async () => {
    let answer: (page: unknown) => void = () => {};
    api.listCandidates.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { unmount } = renderList("fit=weak&page=9");

    unmount();
    await act(async () => answer(candidatePage([candidateRow()], { page: 2, pageCount: 2 })));

    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("ignores an automatic refresh that answers after the page was left (CR-1)", async () => {
    vi.useFakeTimers();
    let answer: (page: unknown) => void = () => {};
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([candidateRow()], { page: 3, pageCount: 3 }))
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const { unmount } = renderList("page=3");
    await flushWithFakeTimers();
    await act(() => vi.advanceTimersByTimeAsync(SLOW));
    expect(api.listCandidates).toHaveBeenCalledTimes(2);

    unmount();
    await act(async () => answer(candidatePage([candidateRow()], { page: 1, pageCount: 1 })));

    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("starts no second request when Refresh is pressed while a new address loads (CR-3)", async () => {
    api.listCandidates
      .mockResolvedValueOnce(candidatePage([candidateRow()]))
      .mockReturnValue(new Promise(() => {}));
    const { rerender } = renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });

    navigateTo(rerender, `${LIST_PATH}?status=failed`);
    const refresh = screen.getByRole("button", { name: "Refresh" }) as HTMLButtonElement;
    fireEvent.click(refresh);

    expect(refresh.disabled).toBe(true);
    expect(api.listCandidates).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Refreshing…" })).toBeNull();
  });

  it("shows the filter summary without an alert and says it once in the panel's polite region (CR-18, NFR-21)", async () => {
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    renderList();
    await screen.findByRole("link", { name: "Mei Tanaka" });
    openFilters();
    const [scoreMin] = screen.getAllByLabelText("Min");

    fireEvent.change(scoreMin, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    expect(document.activeElement).toBe(scoreMin);
    await waitFor(() => expect(filterLiveRegion().textContent).toBe("1 filter needs a fix before it can be applied."));
  });

  it("announces nothing and shows no alert for invalid filters already in the address (CR-18)", async () => {
    renderList("score_min=abc");

    expect(await screen.findByText("1 filter needs a fix before it can be applied.")).toBeTruthy();
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    expect(filterLiveRegion().textContent).toBe("");
  });

  it("announces the list at once after an Apply that changes nothing, and asks for no new address (CR-19)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    const { container } = renderList("fit=strong");
    await flushWithFakeTimers();
    openFilters();

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(navigation.router.push).not.toHaveBeenCalled();
    expect(pageLiveRegion(container).textContent).toBe("1 candidate shown.");
  });

  it("leaves no announcement waiting after an Apply that changes nothing: a later refresh says nothing (CR-19, S4-B28)", async () => {
    vi.useFakeTimers();
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow()]));
    const { container } = renderList("fit=strong");
    await flushWithFakeTimers();
    openFilters();
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await act(() => vi.advanceTimersByTimeAsync(50));
    api.listCandidates.mockResolvedValue(candidatePage([candidateRow(), candidateRow({ id: "c-2", name: "Ada Brooks" })]));

    await act(() => vi.advanceTimersByTimeAsync(SLOW + 50));

    // A text left waiting would now say "2 candidates shown."; the Apply's own text stays.
    expect(screen.getByText("Ada Brooks")).toBeTruthy();
    expect(pageLiveRegion(container).textContent).toBe("1 candidate shown.");
  });

  it("keeps Copied for COPIED_FEEDBACK_MILLISECONDS, then shows Copy link again (CR-10)", async () => {
    vi.useFakeTimers();
    clipboard.writeText.mockResolvedValue(undefined);
    api.listCandidates.mockResolvedValue(candidatePage([]));
    renderList();
    await flushWithFakeTimers();

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await flushWithFakeTimers();
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();

    await act(() => vi.advanceTimersByTimeAsync(COPIED_FEEDBACK_MILLISECONDS - 1));
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
  });
});
