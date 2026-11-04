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
  await screen.findByRole("heading", { level: 1, name: list.roleTitle });
}

function rows() {
  return within(screen.getByRole("list", { name: "Criteria versions, newest first" })).getAllByRole("link");
}

describe("VersionsListPage (screen 12, S6-B1)", () => {
  it("shows skeleton rows while loading", () => {
    api.listVersions.mockReturnValue(new Promise(() => {}));
    render(<VersionsListPage roleId="role-1" />);
    expect(screen.getByRole("status").textContent).toBe("Loading versions");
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

  it("shows the error with Retry, and announces the versions after Retry (S6-E14)", async () => {
    api.listVersions.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(versionList(fourVersions()));
    render(<VersionsListPage roleId="role-1" />);

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { level: 1, name: "History couldn’t be loaded" })).toBeTruthy();
    expect(alert.textContent).toContain("The connection was interrupted before the versions arrived. Nothing has been lost.");
    expect(screen.queryByRole("list")).toBeNull();

    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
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
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("<b>Lead</b> <script>x()</script>");
    expect(document.querySelector("main b, h1 b, h1 script")).toBeNull();
  });

  it("offers no control that changes data (S6-B14)", async () => {
    await renderLoaded();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
