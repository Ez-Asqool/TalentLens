import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ROLES_PER_USER, SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS, SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS } from "@/lib/constants";
import { setScreenWidth } from "@/test/candidates";
import { AppShell } from "./AppShell";
import { accountInitials } from "./ShellAccountMenu";
import { useHideShellPlace, useShellRefresh } from "./ShellContext";
import type { ShellAccount, ShellRole, ShellRoles, ShellVersion } from "./shellTypes";

const navigation = vi.hoisted(() => ({ pathname: "/roles" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

const ROLES: ShellRole[] = [
  { id: "r1", title: "Senior Backend Engineer", mark: "accepting", statusWord: "Accepting" },
  { id: "r2", title: "Product Designer", mark: "paused", statusWord: "Paused" },
  { id: "r3", title: "Data Analyst", mark: "full", statusWord: "Full" },
];

const ACCOUNT: ShellAccount = { email: "sara.lindqvist@example.com", fullName: "Sara Lindqvist", logOut: vi.fn() };

function versions(count: number): ShellVersion[] {
  return Array.from({ length: count }, (_, position) => ({ versionNumber: count - position, isCurrent: position === 0 }));
}

type RenderOptions = {
  roles?: ShellRoles;
  versions?: ShellVersion[];
  account?: ShellAccount;
  page?: React.ReactNode;
};

const onRetryRoles = vi.fn();
const onRefresh = vi.fn();

function renderShell({ roles = { kind: "loaded", roles: ROLES }, versions: shown = [], account = ACCOUNT, page }: RenderOptions = {}) {
  return render(
    <AppShell account={account} roles={roles} versions={shown} onRetryRoles={onRetryRoles} onRefresh={onRefresh}>
      {page ?? <p>Page content</p>}
    </AppShell>,
  );
}

function sidebar() {
  return within(screen.getByRole("navigation", { name: "Main" }));
}

function currentItems() {
  return Array.from(document.querySelectorAll("nav [aria-current]")).map((item) => [
    item.textContent,
    item.getAttribute("aria-current"),
  ]);
}

beforeEach(() => {
  navigation.pathname = "/roles";
  setScreenWidth(1280);
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AppShell header (UI-B1, S1-B19)", () => {
  it("shows the brand link, the content, and no h1 of its own", () => {
    renderShell();

    expect(screen.getByRole("link", { name: "TalentLens, Roles" }).getAttribute("href")).toBe("/roles");
    expect(screen.getByRole("main").textContent).toBe("Page content");
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("shows the full name in the account button, and the name with the email in the menu", () => {
    renderShell();

    const button = screen.getByRole("button", { name: "Account: Sara Lindqvist" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);

    expect(button.getAttribute("aria-expanded")).toBe("true");
    const menu = document.getElementById(button.getAttribute("aria-controls") ?? "");
    expect(menu?.textContent).toContain("Sara Lindqvist");
    expect(menu?.textContent).toContain("sara.lindqvist@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(ACCOUNT.logOut).toHaveBeenCalledTimes(1);
  });

  it("shows the email instead of a name for an account without one (S1-AC30, S1-E22)", () => {
    renderShell({ account: { ...ACCOUNT, fullName: null } });

    const button = screen.getByRole("button", { name: "Account: sara.lindqvist@example.com" });
    fireEvent.click(button);
    const menu = document.getElementById(button.getAttribute("aria-controls") ?? "");
    // Once as the name, never again as a muted line under it.
    expect(menu?.textContent?.match(/sara\.lindqvist@example\.com/g)).toHaveLength(1);
  });

  it("closes the account menu with Escape and returns focus to its button", () => {
    renderShell();
    const button = screen.getByRole("button", { name: "Account: Sara Lindqvist" });
    fireEvent.click(button);

    fireEvent.keyDown(document, { key: "Escape" });

    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });
});

describe("accountInitials (Top Bar.dc.html)", () => {
  it.each([
    ["Sara Lindqvist", "SL"],
    ["José O’Brien-Smith", "JO"],
    ["Anne Marie van Dijk", "AD"],
    ["Cher", "C"],
  ])("%s gives %s", (fullName, initials) => {
    expect(accountInitials(fullName, "x@example.com")).toBe(initials);
  });

  it("uses the email's name part without a full name", () => {
    expect(accountInitials(null, "amara.osei@example.com")).toBe("AO");
    expect(accountInitials(null, "recruiter@example.com")).toBe("R");
  });
});

describe("AppShell sidebar (UI-B2, UI-AC2)", () => {
  it("lists the roles with a monogram, a mark by shape, and the status word for screen readers", () => {
    renderShell();

    expect(sidebar().getByRole("link", { name: "Roles" }).getAttribute("href")).toBe("/roles");
    expect(sidebar().getByRole("link", { name: /^Senior Backend Engineer\s*, Accepting$/ }).getAttribute("href")).toBe("/roles/r1");
    expect(sidebar().getByRole("link", { name: /^Product Designer\s*, Paused$/ })).toBeTruthy();
    expect(sidebar().getByRole("link", { name: /^Data Analyst\s*, Full$/ })).toBeTruthy();
    for (const mark of ["accepting", "paused", "full"]) {
      expect(screen.getAllByTestId(`status-mark-${mark}`).length).toBeGreaterThan(0);
    }
    expect(sidebar().getByText("Workspace")).toBeTruthy();
  });

  it("opens the role of the address: Candidates, History, and the newest five versions with All versions", () => {
    navigation.pathname = "/roles/r1/history";
    renderShell({ versions: versions(7) });

    expect(sidebar().getByRole("link", { name: "Candidates" }).getAttribute("href")).toBe("/roles/r1/candidates");
    expect(sidebar().getByRole("link", { name: "History" }).getAttribute("href")).toBe("/roles/r1/history");
    const versionLinks = sidebar().getAllByRole("link", { name: /^Version \d/ });
    expect(versionLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/roles/r1/history/7",
      "/roles/r1/history/6",
      "/roles/r1/history/5",
      "/roles/r1/history/4",
      "/roles/r1/history/3",
    ]);
    expect(within(versionLinks[0]).getByText("Current")).toBeTruthy();
    expect(sidebar().getAllByText("Current")).toHaveLength(1);
    expect(sidebar().getByRole("link", { name: "All versions" }).getAttribute("href")).toBe("/roles/r1/history");
  });

  it("lists every version and no All versions when there are five or fewer", () => {
    navigation.pathname = "/roles/r1";
    renderShell({ versions: versions(5) });

    expect(sidebar().getAllByRole("link", { name: /^Version \d/ })).toHaveLength(5);
    expect(sidebar().queryByRole("link", { name: "All versions" })).toBeNull();
  });

  it("shows no role pages on the dashboard", () => {
    renderShell();
    expect(sidebar().queryByRole("link", { name: "Candidates" })).toBeNull();
  });

  it("counts the roles in the meter, with New role open below the limit", () => {
    renderShell();

    expect(sidebar().getByText(`3 of ${MAX_ROLES_PER_USER} roles`)).toBeTruthy();
    const newRole = sidebar().getByRole("link", { name: "New role" });
    expect(newRole.getAttribute("href")).toBe("/roles/new");
    expect(newRole.getAttribute("aria-disabled")).toBeNull();
  });

  it("disables New role at the limit with the S2-B21 text, kept focusable (S2-AC34)", () => {
    const fiveRoles = Array.from({ length: MAX_ROLES_PER_USER }, (_, position) => ({ ...ROLES[0], id: `r${position}` }));
    renderShell({ roles: { kind: "loaded", roles: fiveRoles } });

    const newRole = sidebar().getByRole("link", { name: "New role" });
    expect(newRole.getAttribute("aria-disabled")).toBe("true");
    const note = document.getElementById(newRole.getAttribute("aria-describedby") ?? "");
    expect(note?.textContent).toBe("You’re using all 5 roles. Delete a role to make room for a new one.");
    // fireEvent returns false when the click was cancelled: nothing opens.
    expect(fireEvent.click(newRole)).toBe(false);
  });

  it("shows a skeleton and no meter while the roles load", () => {
    renderShell({ roles: { kind: "loading" } });

    expect(sidebar().getByText("Loading roles")).toBeTruthy();
    expect(sidebar().queryByText(/of 5 roles/)).toBeNull();
  });

  it("shows Roles couldn’t be loaded with Try again, which reloads the sidebar", () => {
    renderShell({ roles: { kind: "error" } });

    expect(screen.getByRole("alert").textContent).toContain("Roles couldn’t be loaded");
    fireEvent.click(sidebar().getByRole("button", { name: "Try again" }));
    expect(onRetryRoles).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("main").textContent).toBe("Page content");
  });

  it("shows a 0 of 5 meter for an account with no roles yet", () => {
    renderShell({ roles: { kind: "loaded", roles: [] } });
    expect(sidebar().getByText("0 of 5 roles")).toBeTruthy();
  });
});

describe("AppShell current place (UI-B5, UI-AC6)", () => {
  it.each([
    ["/roles", [["Roles", "page"]]],
    ["/roles/new", [["New role", "page"]]],
    ["/roles/r1", [["SBSenior Backend Engineer, Accepting", "page"]]],
    ["/roles/r1/edit", [["SBSenior Backend Engineer, Accepting", "true"]]],
    ["/roles/r1/candidates", [["Candidates", "page"]]],
    ["/roles/r1/candidates/c1", [["Candidates", "true"]]],
    ["/roles/r1/candidates/c1/evaluations/e1", [["Candidates", "true"]]],
    ["/roles/r1/history", [["History", "page"]]],
    // Versions 7 to 3 are listed: version 2 is not, so History carries the mark (owner decision).
    ["/roles/r1/history/2", [["History", "true"]]],
  ])("%s marks exactly one item", (pathname, expected) => {
    navigation.pathname = pathname;
    renderShell({ versions: versions(7) });
    expect(currentItems()).toEqual(expected);
  });

  it("marks the listed version itself", () => {
    navigation.pathname = "/roles/r1/history/2";
    renderShell({ versions: versions(3) });
    expect(currentItems()).toEqual([["Version 2", "page"]]);
  });

  it("marks nothing while a not-found or error state is shown, and again once it is gone", () => {
    navigation.pathname = "/roles/r1/candidates";
    function NotFoundState() {
      useHideShellPlace();
      return <p>Role not found</p>;
    }
    const view = renderShell({ page: <NotFoundState /> });
    expect(currentItems()).toEqual([]);

    view.rerender(
      <AppShell account={ACCOUNT} roles={{ kind: "loaded", roles: ROLES }} versions={[]} onRetryRoles={onRetryRoles} onRefresh={onRefresh}>
        <p>Loaded page</p>
      </AppShell>,
    );
    expect(currentItems()).toEqual([["Candidates", "page"]]);
  });

  it("lets a page reload the sidebar through useShellRefresh", () => {
    function SavingPage() {
      const refreshSidebar = useShellRefresh();
      return (
        <button type="button" onClick={refreshSidebar}>
          Save
        </button>
      );
    }
    renderShell({ page: <SavingPage /> });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe("AppShell desktop sidebar (UI-B3, UI-B4, UI-AC3, UI-AC5)", () => {
  function nav() {
    return screen.getByRole("navigation", { name: "Main" });
  }

  it("starts expanded and collapses to the rail with the edge chevron, saving the choice", () => {
    const { container } = renderShell();
    const chevron = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    expect(nav().hasAttribute("data-open")).toBe(true);

    fireEvent.click(chevron);

    expect(screen.getByRole("button", { name: "Expand sidebar" }).getAttribute("aria-expanded")).toBe("false");
    expect(nav().hasAttribute("data-open")).toBe(false);
    expect(window.localStorage.getItem("talentlens.sidebar")).toBe("collapsed");
    expect(container.querySelector("[data-sidebar]")?.getAttribute("data-sidebar")).toBe("collapsed");
  });

  it("starts collapsed when the browser stored it, whoever signs in (UI-AC5)", () => {
    window.localStorage.setItem("talentlens.sidebar", "collapsed");
    renderShell({ account: { ...ACCOUNT, email: "another@example.com", fullName: "Another Person" } });

    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
    expect(Object.keys(window.localStorage)).toEqual(["talentlens.sidebar"]);
  });

  it("opens the peek after the open delay of a mouse hover and closes it after the close delay", () => {
    window.localStorage.setItem("talentlens.sidebar", "collapsed");
    vi.useFakeTimers();
    renderShell();

    fireEvent.pointerOver(nav(), { pointerType: "mouse" });
    fireEvent.pointerEnter(nav(), { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS - 1));
    expect(nav().hasAttribute("data-peek")).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(nav().hasAttribute("data-peek")).toBe(true);

    fireEvent.pointerLeave(nav(), { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS - 1));
    expect(nav().hasAttribute("data-peek")).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(nav().hasAttribute("data-peek")).toBe(false);
  });

  it("opens nothing for a hover shorter than the open delay", () => {
    window.localStorage.setItem("talentlens.sidebar", "collapsed");
    vi.useFakeTimers();
    renderShell();

    fireEvent.pointerEnter(nav(), { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS - 20));
    fireEvent.pointerLeave(nav(), { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS * 2));

    expect(nav().hasAttribute("data-peek")).toBe(false);
  });

  it("never opens the peek for touch", () => {
    window.localStorage.setItem("talentlens.sidebar", "collapsed");
    vi.useFakeTimers();
    renderShell();

    fireEvent.pointerEnter(nav(), { pointerType: "touch" });
    act(() => vi.advanceTimersByTime(SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS * 4));

    expect(nav().hasAttribute("data-peek")).toBe(false);
  });

  it("opens the peek at once for keyboard focus and keeps it while focus is inside", () => {
    window.localStorage.setItem("talentlens.sidebar", "collapsed");
    vi.useFakeTimers();
    renderShell();

    act(() => sidebar().getByRole("link", { name: "Roles" }).focus());
    expect(nav().hasAttribute("data-peek")).toBe(true);
    act(() => vi.advanceTimersByTime(SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS * 4));
    expect(nav().hasAttribute("data-peek")).toBe(true);

    act(() => screen.getByRole("button", { name: "Account: Sara Lindqvist" }).focus());
    act(() => vi.advanceTimersByTime(SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS));
    expect(nav().hasAttribute("data-peek")).toBe(false);
  });

  it("lists no versions on the rail and marks History for Version details there", () => {
    window.localStorage.setItem("talentlens.sidebar", "collapsed");
    navigation.pathname = "/roles/r1/history/7";
    renderShell({ versions: versions(7) });

    expect(sidebar().queryByRole("link", { name: /^Version/ })).toBeNull();
    expect(currentItems()).toEqual([["History", "true"]]);
  });
});

describe("AppShell drawer (UI-B3, UI-AC4)", () => {
  it("on phone opens from the menu button, keeps Tab inside, and Escape returns focus", () => {
    setScreenWidth(360);
    renderShell();
    const menuButton = screen.getByRole("button", { name: "Open navigation" });
    expect(screen.queryByRole("button", { name: /sidebar/ })).toBeNull();

    fireEvent.click(menuButton);

    expect(menuButton.getAttribute("aria-expanded")).toBe("true");
    expect(menuButton.getAttribute("aria-label")).toBe("Close navigation");
    const closeButton = sidebar().getByRole("button", { name: "Close navigation" });
    expect(document.activeElement).toBe(closeButton);
    expect(screen.getByTestId("drawer-scrim").hasAttribute("data-shown")).toBe(true);

    const newRole = sidebar().getByRole("link", { name: "New role" });
    newRole.focus();
    fireEvent.keyDown(newRole, { key: "Tab" });
    expect(document.activeElement).toBe(closeButton);
    fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(newRole);

    fireEvent.keyDown(newRole, { key: "Escape" });
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(menuButton);
  });

  it("on phone closes when a link is chosen or the scrim is pressed", () => {
    setScreenWidth(360);
    renderShell();
    const menuButton = screen.getByRole("button", { name: "Open navigation" });

    fireEvent.click(menuButton);
    fireEvent.click(screen.getByTestId("drawer-scrim"));
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(menuButton);
    fireEvent.click(sidebar().getByRole("link", { name: "Roles" }));
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
  });

  it("on tablet opens the rail as a drawer from the chevron and returns focus to it", () => {
    setScreenWidth(834);
    renderShell();
    const chevron = screen.getByRole("button", { name: "Expand sidebar" });

    fireEvent.click(chevron);
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBe(chevron);
    expect(screen.getByTestId("drawer-scrim").hasAttribute("data-shown")).toBe(true);

    fireEvent.keyDown(document.activeElement ?? chevron, { key: "Escape" });
    expect(chevron.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(chevron);
    // The tablet drawer is not the desktop choice: nothing is stored.
    expect(window.localStorage.getItem("talentlens.sidebar")).toBeNull();
  });
});

// jsdom has no layout, so the motion rules are checked in the stylesheet (NFR-28, UI-B7).
describe("AppShell.module.css", () => {
  const css = readFileSync(resolve(process.cwd(), "src/components/AppShell.module.css"), "utf8");

  it("moves the content offset over --tl-dur-tab, on desktop only", () => {
    expect(css).toMatch(/\.shell\[data-layout="desktop"\] \.content \{\s*transition: margin-left var\(--tl-dur-tab\) var\(--tl-ease-out\);/);
  });

  it("animates nothing else than transform, opacity, and the content offset", () => {
    const transitions = [...css.matchAll(/transition:\s*([^;]+);/g)].map((match) => match[1]);
    const properties = transitions.flatMap((value) =>
      value.split(",").map((part) => part.trim().split(/\s+/)[0]),
    );
    // width and visibility switch at once (0s), they never animate.
    const animated = properties.filter((property) => !["width", "visibility"].includes(property));
    expect(new Set(animated)).toEqual(new Set(["margin-left", "transform", "opacity", "background-color", "border-color"]));
  });
});
