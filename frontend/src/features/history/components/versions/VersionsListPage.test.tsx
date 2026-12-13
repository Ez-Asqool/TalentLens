import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { formatTime } from "@/lib/dates";
import { resetScreenWidth, setScreenWidth } from "@/test/candidates";
import { fourVersions, versionList, versionSummary } from "@/test/history";
import { VersionsListPage } from "./VersionsListPage";

const api = vi.hoisted(() => ({ listVersions: vi.fn() }));
vi.mock("../../api", () => api);

afterEach(() => {
  resetScreenWidth();
});

async function renderLoaded(list = versionList()) {
  api.listVersions.mockResolvedValue(list);
  render(<VersionsListPage roleId="role-1" />);
  await screen.findByRole("heading", { level: 1, name: "History" });
}

function rows() {
  return within(screen.getByRole("list", { name: "Criteria versions, newest first" })).getAllByRole("link");
}

describe("VersionsListPage (screen 12, S6-B1)", () => {
  it("shows skeleton rows while loading", () => {
    api.listVersions.mockReturnValue(new Promise(() => {}));
    render(<VersionsListPage roleId="role-1" />);
    expect(screen.getByRole("heading", { level: 1, name: "Loading versions" }).getAttribute("aria-busy")).toBe("true");
  });

  it("lists every version newest first, each row a link to the version, Current on the latest only", async () => {
    await renderLoaded();

    expect(api.listVersions).toHaveBeenCalledWith("role-1");
    expect(screen.getByText("4 versions")).toBeTruthy();
    // The sidebar replaces the back link (UI-B6, UI-AC7).
    expect(screen.queryByRole("link", { name: /Back to role/ })).toBeNull();
    const links = rows();
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/roles/role-1/history/4",
      "/roles/role-1/history/3",
      "/roles/role-1/history/2",
      "/roles/role-1/history/1",
    ]);
    expect(within(links[0]).getByText("Version 4")).toBeTruthy();
    expect(within(links[0]).getByText("Current")).toBeTruthy();
    expect(links.slice(1).some((link) => within(link).queryByText("Current"))).toBe(false);
    expect(within(links[2]).getByText("6 candidates evaluated")).toBeTruthy();
    expect(within(links[3]).getByText("1 candidate evaluated")).toBeTruthy();
    expect(within(links[0]).getByText(`Created 23 Oct 2026 at ${formatTime("2026-10-23T09:12:00Z")}`)).toBeTruthy();
  });

  it("shows one row marked Current for a role with only version 1 (S6-E1)", async () => {
    await renderLoaded(versionList([versionSummary({ versionNumber: 1, isCurrent: true, evaluatedCandidateCount: 2 })]));
    expect(screen.getByText("1 version")).toBeTruthy();
    expect(rows()).toHaveLength(1);
    expect(screen.getByText("Current")).toBeTruthy();
  });

  it("shows many versions in one list without pagination (S6-E13)", async () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      versionSummary({ versionNumber: 12 - index, isCurrent: index === 0 }),
    );
    await renderLoaded(versionList(many));
    expect(rows()).toHaveLength(12);
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });

  it.each([1280, 834, 390])("at %ipx keeps the date and the count in each row, once", async (width) => {
    setScreenWidth(width);
    await renderLoaded();
    const first = rows()[0];
    expect(within(first).getAllByText(/^Created /)).toHaveLength(1);
    expect(within(first).getAllByText("4 candidates evaluated")).toHaveLength(1);
  });

  it("shows the error with Try again, and announces the versions after Try again (S6-E14)", async () => {
    api.listVersions.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(versionList(fourVersions()));
    render(<VersionsListPage roleId="role-1" />);

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { level: 2, name: "History couldn’t be loaded" })).toBeTruthy();
    expect(alert.textContent).toContain("The connection was interrupted before the versions arrived. Nothing has been lost.");
    expect(screen.queryByRole("list")).toBeNull();

    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("4 versions");
    await act(async () => {});
    expect(screen.getByText("Versions loaded.")).toBeTruthy();
  });

  it("shows Role not found for a missing or someone else's role (S6-B15)", async () => {
    api.listVersions.mockRejectedValue(new ApiError("not_found"));
    render(<VersionsListPage roleId="other" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Role not found" })).toBeTruthy();
  });

  it("shows the role title as plain text (S6-AC19)", async () => {
    await renderLoaded({ ...versionList(), roleTitle: "<b>Lead</b> <script>x()</script>" });
    expect(screen.getByText("<b>Lead</b> <script>x()</script>")).toBeTruthy();
    expect(document.querySelector("main b, h1 b, h1 script")).toBeNull();
  });

  it("offers no control that changes data (S6-B14)", async () => {
    await renderLoaded();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});

function expectOneH1(name: string) {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe(name);
}

describe("VersionsListPage: one h1 per state (UI-B10, UI-AC11)", () => {
  it("has only the hidden busy h1 while loading", () => {
    api.listVersions.mockReturnValue(new Promise(() => {}));
    render(<VersionsListPage roleId="role-1" />);
    expectOneH1("Loading versions");
    expect(screen.getByRole("heading", { level: 1 }).className).toBe("visually-hidden");
  });

  it("has the Page Header's h1 History with the role title as context once loaded", async () => {
    await renderLoaded();
    expectOneH1("History");
    expect(screen.getByText("Senior Backend Engineer")).toBeTruthy();
  });

  it("keeps the Page Header's h1 without the role title on the error", async () => {
    api.listVersions.mockRejectedValue(new ApiError("network"));
    render(<VersionsListPage roleId="role-1" />);
    await screen.findByRole("alert");
    expectOneH1("History");
    expect(screen.queryByText("Senior Backend Engineer")).toBeNull();
    expect(screen.queryByText(/versions?$/)).toBeNull();
  });

  it("has the card's h1 only on Role not found, with its Back to roles button", async () => {
    api.listVersions.mockRejectedValue(new ApiError("not_found"));
    render(<VersionsListPage roleId="other" />);
    await screen.findByText("This role doesn’t exist, or you don’t have access to it.");
    expectOneH1("Role not found");
    expect(screen.queryByRole("heading", { level: 1, name: "History" })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to roles" }).getAttribute("href")).toBe("/roles");
  });
});

describe("VersionsListPage: version cards and back links (S6-B18, S6-AC22, UI-B6)", () => {
  it("has no back link or breadcrumb in the loaded state (UI-AC7)", async () => {
    await renderLoaded();
    expect(screen.queryByRole("link", { name: /^Back to/ })).toBeNull();
    expect(screen.queryByRole("navigation", { name: /breadcrumb/i })).toBeNull();
  });

  it("makes each whole card one link that holds the version, its date, its count, and Current", async () => {
    await renderLoaded();
    const cards = within(screen.getByRole("list", { name: "Criteria versions, newest first" })).getAllByRole("listitem");
    expect(cards).toHaveLength(4);
    cards.forEach((card) => expect(within(card).getAllByRole("link")).toHaveLength(1));
    const first = within(cards[0]).getByRole("link");
    expect(first.textContent).toContain("Version 4");
    expect(first.textContent).toContain("Current");
    expect(first.textContent).toContain("Created 23 Oct 2026");
    expect(first.textContent).toContain("4 candidates evaluated");
  });

  it("says 0 candidates evaluated for a version nobody was evaluated with", async () => {
    await renderLoaded(versionList([versionSummary({ versionNumber: 1, isCurrent: true, evaluatedCandidateCount: 0 })]));
    expect(within(rows()[0]).getByText("0 candidates evaluated")).toBeTruthy();
  });
});
