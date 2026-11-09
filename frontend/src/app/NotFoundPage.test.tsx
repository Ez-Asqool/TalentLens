import { render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NotFound from "./not-found";

const navigation = vi.hoisted(() => ({ pathname: "/roles" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, useRouter: () => ({ replace: vi.fn() }) }));

// The session check has its own tests; it is replaced here so the shell can be checked. Rendering
// it records that a session was asked for.
const session = vi.hoisted(() => ({ checked: vi.fn() }));
vi.mock("@/features/auth/components/RecruiterSession", () => ({
  RecruiterSession: ({ children }: { children: (account: object) => ReactNode }) => {
    session.checked();
    return children({ email: "sara@example.com", fullName: "Sara Lindqvist", logOut: () => {} });
  },
}));

const api = vi.hoisted(() => ({ listRoles: vi.fn(), listVersions: vi.fn() }));
vi.mock("@/features/roles/api", () => ({ listRoles: api.listRoles }));
vi.mock("@/features/history/api", () => ({ listVersions: api.listVersions }));

beforeEach(() => {
  api.listRoles.mockResolvedValue([]);
  api.listVersions.mockResolvedValue({ roleTitle: "Role", currentVersion: 1, versions: [] });
});

// Exactly one h1 on the page, with this name (UI-B10, UI-AC11).
function expectOneH1(name: string) {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe(name);
}

describe("Not found page (CR-14, screen 14)", () => {
  it("shows Page not found inside the app shell for a recruiter address, with one h1 (UI-B1, UI-AC11)", async () => {
    navigation.pathname = "/roles/role-1/candidate";
    render(<NotFound />);

    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expectOneH1("Page not found");
    expect(session.checked).toHaveBeenCalled();
    await waitFor(() => expect(api.listRoles).toHaveBeenCalled());
  });

  it("marks no sidebar item as the current place while it is shown (UI-B5)", async () => {
    navigation.pathname = "/roles/missing";
    render(<NotFound />);

    await waitFor(() => expect(api.listRoles).toHaveBeenCalled());
    const sidebar = screen.getByRole("navigation", { name: "Main" });
    expect(sidebar.querySelector("[aria-current]")).toBeNull();
  });

  it("offers Go to Roles and the design's text", () => {
    navigation.pathname = "/roles/role-1/history/9/x";
    render(<NotFound />);

    expect(screen.getByRole("link", { name: "Go to Roles" }).getAttribute("href")).toBe("/roles");
    expect(
      screen.getByText("There’s no page at this address. The link may be incomplete, or the page may have been removed."),
    ).toBeTruthy();
  });

  it.each(["/apply/k7Q2mX9pR4/extra", "/no-such-page"])(
    "shows Page not found without the shell or a session check for %s, with one h1 (UI-AC11)",
    (pathname) => {
      navigation.pathname = pathname;
      render(<NotFound />);

      expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
      expect(session.checked).not.toHaveBeenCalled();
      expect(screen.getAllByRole("main")).toHaveLength(1);
      expectOneH1("Page not found");
    },
  );
});
