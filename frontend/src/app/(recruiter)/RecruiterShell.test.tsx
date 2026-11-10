import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useShellAccount, useShellRefresh } from "@/components/ShellContext";
import { useShowToast } from "@/components/ToastStack";
import type { RoleSummary } from "@/features/roles/types";
import { ApiError } from "@/lib/api/errors";
import { RecruiterArea } from "./RecruiterShell";

const navigation = vi.hoisted(() => ({ pathname: "/roles" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, useRouter: () => ({ replace: vi.fn() }) }));

// The session check has its own tests; here it hands over a signed-in account at once.
vi.mock("@/features/auth/components/RecruiterSession", () => ({
  RecruiterSession: ({ children }: { children: (account: object) => ReactNode }) =>
    children({ email: "sara@example.com", fullName: "Sara Lindqvist", logOut: () => {} }),
}));

const api = vi.hoisted(() => ({ listRoles: vi.fn(), listVersions: vi.fn() }));
vi.mock("@/features/roles/api", () => ({ listRoles: api.listRoles }));
vi.mock("@/features/history/api", () => ({ listVersions: api.listVersions }));

function summary(id: string, title: string, status: RoleSummary["status"]): RoleSummary {
  return { id, title, status, createdAt: "2026-10-01T10:00:00Z", candidateCount: 1, maxApplications: 10, applicationsLeft: null, publicToken: `token-${id}` };
}

const ROLES = [summary("r1", "Senior Backend Engineer", "accepting"), summary("r2", "Product Designer", "disabled")];

function sidebar() {
  return within(screen.getByRole("navigation", { name: "Main" }));
}

function PageUsingTheToastStack() {
  useShowToast();
  const refreshSidebar = useShellRefresh();
  return (
    <button type="button" onClick={refreshSidebar}>
      Save
    </button>
  );
}

beforeEach(() => {
  navigation.pathname = "/roles";
  api.listRoles.mockResolvedValue(ROLES);
  api.listVersions.mockResolvedValue({
    roleTitle: "Senior Backend Engineer",
    currentVersion: 2,
    versions: [
      { versionNumber: 2, createdAt: "2026-10-02T10:00:00Z", isCurrent: true, evaluatedCandidateCount: 0 },
      { versionNumber: 1, createdAt: "2026-10-01T10:00:00Z", isCurrent: false, evaluatedCandidateCount: 3 },
    ],
  });
});

describe("RecruiterShell (UI-B1, UI-B2)", () => {
  it("shows the roles with the interface word Paused for a disabled role (S2-B18)", async () => {
    render(<RecruiterArea>{<p>Dashboard</p>}</RecruiterArea>);

    expect(await sidebar().findByRole("link", { name: /^Product Designer\s*, Paused$/ })).toBeTruthy();
    expect(screen.getByRole("main").textContent).toBe("Dashboard");
    expect(api.listVersions).not.toHaveBeenCalled();
  });

  it("shows Paused, not Full, in the sidebar for a role that is paused and full (S2-AC10)", async () => {
    // The backend derives the status: paused wins over full (S2-B1).
    const pausedAndFull = { ...summary("r3", "Support Lead", "disabled"), candidateCount: 10, maxApplications: 10 };
    api.listRoles.mockResolvedValue([pausedAndFull]);
    render(<RecruiterArea>{<p>Dashboard</p>}</RecruiterArea>);

    const link = await sidebar().findByRole("link", { name: /^Support Lead\s*, Paused$/ });
    expect(link.textContent).not.toContain("Full");
    expect(sidebar().queryByText(/Full/)).toBeNull();
  });

  it("loads the versions of the role in the address", async () => {
    navigation.pathname = "/roles/r1/history";
    render(<RecruiterArea>{<p>History</p>}</RecruiterArea>);

    expect(await sidebar().findByRole("link", { name: /^Version 2/ })).toBeTruthy();
    expect(api.listVersions).toHaveBeenCalledWith("r1");
  });

  it("shows the error with Try again when the roles cannot be loaded, and loads on Try again", async () => {
    api.listRoles.mockRejectedValueOnce(new ApiError("network"));
    render(<RecruiterArea>{<p>Dashboard</p>}</RecruiterArea>);

    fireEvent.click(await sidebar().findByRole("button", { name: "Try again" }));

    expect(await sidebar().findByRole("link", { name: /^Senior Backend Engineer/ })).toBeTruthy();
    expect(api.listRoles).toHaveBeenCalledTimes(2);
  });

  it("reloads the sidebar on refresh() and keeps the list shown while it does, with the toast stack mounted", async () => {
    render(<RecruiterArea>{<PageUsingTheToastStack />}</RecruiterArea>);
    await sidebar().findByRole("link", { name: /^Senior Backend Engineer/ });
    api.listRoles.mockResolvedValueOnce([...ROLES, summary("r3", "Data Analyst", "full")]);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(sidebar().queryByText("Loading roles")).toBeNull();
    expect(await sidebar().findByRole("link", { name: /^Data Analyst\s*, Full$/ })).toBeTruthy();
    await waitFor(() => expect(sidebar().getByText("3 of 5 roles")).toBeTruthy());
  });

  it("shows Roles and New role with no loading rows once an empty roles list has loaded", async () => {
    api.listRoles.mockResolvedValue([]);
    render(<RecruiterArea>{<p>Dashboard</p>}</RecruiterArea>);

    expect(await sidebar().findByText("0 of 5 roles")).toBeTruthy();
    expect(sidebar().getByRole("link", { name: "Roles" })).toBeTruthy();
    expect(sidebar().getByRole("link", { name: "New role" })).toBeTruthy();
    expect(sidebar().queryByText("Loading roles")).toBeNull();
    expect(sidebar().queryByText("Roles couldn’t be loaded")).toBeNull();
  });

  it("shows the loading rows while the roles list is loading", () => {
    api.listRoles.mockReturnValue(new Promise(() => {}));
    render(<RecruiterArea>{<p>Dashboard</p>}</RecruiterArea>);

    expect(sidebar().getByText("Loading roles")).toBeTruthy();
    expect(sidebar().queryByText("0 of 5 roles")).toBeNull();
  });

  it("shows the error and no loading rows when the roles list fails to load", async () => {
    api.listRoles.mockRejectedValue(new ApiError("network"));
    render(<RecruiterArea>{<p>Dashboard</p>}</RecruiterArea>);

    expect(await sidebar().findByText("Roles couldn’t be loaded")).toBeTruthy();
    expect(sidebar().queryByText("Loading roles")).toBeNull();
    expect(sidebar().getByRole("link", { name: "New role" })).toBeTruthy();
  });

  it("hands the signed-in full name to the page through useShellAccount (S1-B18)", async () => {
    render(<RecruiterArea>{<PageShowingTheName />}</RecruiterArea>);

    expect(await screen.findByText("Name: Sara Lindqvist")).toBeTruthy();
  });
});

function PageShowingTheName() {
  const { fullName } = useShellAccount();
  return <p>Name: {fullName}</p>;
}
