import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RecruiterLayout from "./(recruiter)/layout";
import RecruiterErrorPage from "./(recruiter)/error";
import ErrorPage from "./error";

// UI-AC1, NFR-26: an exception thrown while a page renders shows "Something went wrong" from
// docs/design/System Pages.dc.html. Next.js renders (recruiter)/error.tsx inside the recruiter
// layout, so it is rendered here inside the real layout; app/error.tsx is inside the root layout
// only, so it is rendered alone.

const navigation = vi.hoisted(() => ({ pathname: "/roles/role-1" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

// The session check has its own tests; it is replaced here so the shell can be checked. Rendering
// it records that a session was asked for.
const session = vi.hoisted(() => ({ checked: vi.fn() }));
vi.mock("@/features/auth/components/RecruiterSession", () => ({
  RecruiterSession: ({ children }: { children: (account: object) => ReactNode }) => {
    session.checked();
    return children({ email: "sara@example.com", fullName: "Sara Lindqvist", logOut: () => {} });
  },
}));

const api = vi.hoisted(() => ({ listRoles: vi.fn() }));
vi.mock("@/features/roles/api", () => ({ listRoles: api.listRoles }));

// A message that must never reach the page (NFR-26).
const THROWN = Object.assign(new Error("relation roles does not exist at 10.0.0.5"), { digest: "123" });
const DESCRIPTION = "This page couldn’t be loaded. Nothing you’ve saved has been lost.";

beforeEach(() => {
  api.listRoles.mockResolvedValue([]);
});

// The design's state: one h1, the text announced, Try again, and Go to Roles.
function expectUnexpectedErrorState(retry: () => void) {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe("Something went wrong");
  expect(within(screen.getByRole("alert")).getByText(DESCRIPTION)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Go to Roles" }).getAttribute("href")).toBe("/roles");
  expect(screen.queryByText(/relation roles|10\.0\.0\.5|123/)).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledTimes(1);
}

describe("Recruiter error page, (recruiter)/error.tsx (UI-B1, UI-AC1, NFR-26)", () => {
  it("shows Something went wrong inside the shell, in the one main", async () => {
    const retry = vi.fn();
    render(
      <RecruiterLayout>
        <RecruiterErrorPage error={THROWN} retry={retry} />
      </RecruiterLayout>,
    );

    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { level: 1, name: "Something went wrong" })).toBeTruthy();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(session.checked).toHaveBeenCalled();
    expectUnexpectedErrorState(retry);
    await waitFor(() => expect(api.listRoles).toHaveBeenCalled());
  });
});

describe("Error page outside the recruiter area, app/error.tsx (UI-B1, UI-AC1, NFR-26)", () => {
  it("shows Something went wrong without the shell or a session check, in its own main", () => {
    navigation.pathname = "/apply/k7Q2mX9pR4";
    const retry = vi.fn();
    render(<ErrorPage error={THROWN} retry={retry} />);

    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(session.checked).not.toHaveBeenCalled();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expectUnexpectedErrorState(retry);
  });
});
