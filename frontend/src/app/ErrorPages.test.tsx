import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import buttonStyles from "@/components/Button.module.css";
import RecruiterLayout from "./(recruiter)/layout";
import RecruiterErrorPage from "./(recruiter)/error";
import ErrorPage from "./error";
import GlobalErrorPage from "./global-error";
import { GLOBAL_ERROR_STYLES, GlobalErrorState } from "./GlobalErrorState";

// UI-AC1, NFR-26: an exception thrown while a page renders shows "Something went wrong" from
// docs/design/System Pages.dc.html. Next.js renders (recruiter)/error.tsx inside the recruiter
// layout, so it is rendered here inside the real layout; app/error.tsx is inside the root layout
// only, so it is rendered alone; app/global-error.tsx replaces the root layout, so it is rendered
// to markup on its own, with no provider around it.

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

// The design's state: one h1, the text announced, and Try again; Go to Roles inside the recruiter
// area only.
function expectUnexpectedErrorState(retry: () => void, { hasRolesLink }: { hasRolesLink: boolean }) {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe("Something went wrong");
  expect(within(screen.getByRole("alert")).getByText(DESCRIPTION)).toBeTruthy();
  if (hasRolesLink) {
    expect(screen.getByRole("link", { name: "Go to Roles" }).getAttribute("href")).toBe("/roles");
  } else {
    expect(screen.queryByRole("link", { name: "Go to Roles" })).toBeNull();
    expect(screen.queryByText("Go to Roles")).toBeNull();
  }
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
    expectUnexpectedErrorState(retry, { hasRolesLink: true });
    await waitFor(() => expect(api.listRoles).toHaveBeenCalled());
  });
});

describe("Error page outside the recruiter area, app/error.tsx (UI-B1, UI-AC1, NFR-26)", () => {
  it("shows Something went wrong without the shell or a session check, in its own main, with no Go to Roles", () => {
    navigation.pathname = "/apply/k7Q2mX9pR4";
    const retry = vi.fn();
    render(<ErrorPage error={THROWN} retry={retry} />);

    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(session.checked).not.toHaveBeenCalled();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expectUnexpectedErrorState(retry, { hasRolesLink: false });
  });

  it("has Try again as its one action, the Primary button of a page-level block", () => {
    render(<ErrorPage error={THROWN} retry={vi.fn()} />);

    const alert = screen.getByRole("alert");
    expect(within(alert).queryAllByRole("link")).toHaveLength(0);
    expect(within(alert).getAllByRole("button").map((button) => button.textContent)).toEqual(["Try again"]);
    expect(within(alert).getByRole("button", { name: "Try again" }).className).toContain(buttonStyles.primary);
  });
});

describe("Global error page, app/global-error.tsx (NFR-26)", () => {
  it("renders its own document with one h1, the text announced, and Try again, without any provider", () => {
    const retry = vi.fn();
    // Rendered into a bare container: no layout, no shell, no toast provider, no fonts.
    const html = renderToStaticMarkup(<GlobalErrorPage error={THROWN} retry={retry} reset={vi.fn()} />);

    expect(html.startsWith("<html")).toBe(true);
    expect(html).toContain('lang="en"');
    expect(html).toContain("<body");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).not.toMatch(/relation roles|10\.0\.0\.5|123/);
    expect(html).not.toContain("Go to Roles");
  });

  it("has one h1, its text announced as an alert, and Try again calling Next.js retry", () => {
    const retry = vi.fn();
    // The body of the page, rendered with nothing around it.
    render(<GlobalErrorState retry={retry} />);

    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual(["Something went wrong"]);
    expect(within(screen.getByRole("alert")).getByText(DESCRIPTION)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Try again"]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("brings every style it uses, and uses no CSS variable that the failed layout would have set", () => {
    const html = renderToStaticMarkup(<GlobalErrorPage error={THROWN} retry={vi.fn()} reset={vi.fn()} />);

    expect(html).toContain("<style>");
    expect(GLOBAL_ERROR_STYLES).not.toContain("var(");
    for (const className of html.matchAll(/class="([^"]+)"/g)) {
      for (const name of className[1].split(" ").filter((name) => name.startsWith("tl-global-error"))) {
        expect(GLOBAL_ERROR_STYLES).toContain(`.${name}`);
      }
    }
  });
});
