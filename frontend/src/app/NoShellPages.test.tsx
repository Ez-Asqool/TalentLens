import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSession, installFakeSupabase } from "@/test/fakeSupabase";
import { RecruiterArea } from "./(recruiter)/RecruiterShell";
import ApplyPage from "./(public)/apply/[token]/page";
import LoginPage from "./(auth)/login/page";
import SignupPage from "./(auth)/signup/page";
import RootLayout from "./layout";

// UI-AC1: every recruiter page is inside the shell; Log in, Sign up, the public application page,
// and the session check are not (UI-B1). Next.js wraps a page in every layout.tsx on its path.
// Only (recruiter)/layout.tsx adds the shell, so the recruiter pages are the page files under
// (recruiter)/, and the others get the root layout alone, which adds nothing around them.

vi.mock("next/font/google", () => ({ Fira_Sans: () => ({ variable: "font-sans" }) }));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-title" }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/roles" }));
vi.mock("@/lib/supabase/client", async () => {
  const { fakeSupabaseClient } = await import("@/test/fakeSupabase");
  return { getSupabaseClient: fakeSupabaseClient };
});

// The real session check, recording that it was rendered.
const session = vi.hoisted(() => ({ checked: vi.fn() }));
vi.mock("@/features/auth/components/RecruiterSession", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/auth/components/RecruiterSession")>();
  return {
    RecruiterSession: (props: Parameters<typeof actual.RecruiterSession>[0]) => {
      session.checked();
      return actual.RecruiterSession(props);
    },
  };
});

const fetchMock = vi.fn<typeof fetch>();
const ROLE = { title: "Senior Backend Engineer", description: "Build services." };

beforeEach(() => {
  installFakeSupabase(null);
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(ROLE), { status: 200, headers: { "Content-Type": "application/json" } }),
  );
});

function expectOneH1(title: string) {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe(title);
}

// No sidebar, no session check, and the page's own one main and one h1.
function expectNoShell(title: string) {
  expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  expect(session.checked).not.toHaveBeenCalled();
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expectOneH1(title);
}

describe("Where the shell is (UI-B1, UI-AC1)", () => {
  it("has the shell in the recruiter layout only", () => {
    const layouts = Object.keys(import.meta.glob("./**/layout.tsx")).sort();
    expect(layouts).toEqual(["./(recruiter)/layout.tsx", "./layout.tsx"]);
  });

  it("puts every /roles page under the recruiter layout, and only Log in, Sign up, and the public page outside it", () => {
    const pages = Object.keys(import.meta.glob("./**/page.tsx"));
    const outside = pages.filter((page) => !page.startsWith("./(recruiter)/roles/")).sort();
    // ./page.tsx only sends "/" on to /roles (S1-B3).
    expect(outside).toEqual(["./(auth)/login/page.tsx", "./(auth)/signup/page.tsx", "./(public)/apply/[token]/page.tsx", "./page.tsx"]);
    expect(pages.length).toBeGreaterThan(outside.length);
  });

  it("the root layout adds nothing around a page", () => {
    const markup = renderToStaticMarkup(
      <RootLayout params={Promise.resolve({})}>
        <p>Page</p>
      </RootLayout>,
    );
    // React adds an empty head to a rendered html element.
    expect(markup).toBe('<html lang="en" class="font-sans font-title"><head></head><body><p>Page</p></body></html>');
  });
});

describe("Pages without the shell (UI-B1, UI-AC1)", () => {
  it("Log in", async () => {
    render(await LoginPage({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }));
    expectNoShell("Welcome back");
  });

  it("Sign up", () => {
    render(<SignupPage />);
    expectNoShell("Create your account");
  });

  it("the public application page", async () => {
    render(await ApplyPage({ params: Promise.resolve({ token: "token-1" }), searchParams: Promise.resolve({}) }));
    await screen.findByRole("heading", { level: 1, name: ROLE.title });
    expectNoShell(ROLE.title);
  });

  it("the session check of a recruiter page", () => {
    installFakeSupabase(fakeSession());
    render(
      <RecruiterArea>
        <p>Dashboard</p>
      </RecruiterArea>,
    );

    expect(session.checked).toHaveBeenCalled();
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(screen.queryByText("Dashboard")).toBeNull();
    expectOneH1("Checking your session");
  });
});
