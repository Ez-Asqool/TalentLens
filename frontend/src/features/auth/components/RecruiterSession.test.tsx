import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSession, installFakeSupabase } from "@/test/fakeSupabase";
import { RecruiterSession } from "./RecruiterSession";

const router = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/roles" }));
vi.mock("@/lib/supabase/client", async () => {
  const { fakeSupabaseClient } = await import("@/test/fakeSupabase");
  return { getSupabaseClient: fakeSupabaseClient };
});

beforeEach(() => {
  window.history.replaceState(null, "", "/roles/abc?page=2");
});

function renderProtectedPage() {
  render(
    <RecruiterSession>
      {(account) => (
        <>
          <p>Protected content</p>
          <p>{account.email}</p>
          <p>{account.fullName ?? "No name"}</p>
          <button type="button" onClick={account.logOut}>
            Log out
          </button>
        </>
      )}
    </RecruiterSession>,
  );
}

describe("RecruiterSession", () => {
  it("sends a logged-out visitor to login and back afterwards (S1-AC7, S1-B5)", async () => {
    installFakeSupabase(null);
    renderProtectedPage();

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith("/login?next=%2Froles%2Fabc%3Fpage%3D2"),
    );
    expect(screen.queryByText("Protected content")).toBeNull();
  });

  it("shows nothing protected while the session is being read, with one hidden busy h1 (UI-AC11)", () => {
    installFakeSupabase(fakeSession());
    renderProtectedPage();

    expect(screen.queryByText("Protected content")).toBeNull();
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toBe("Checking your session");
    expect(headings[0].getAttribute("aria-busy")).toBe("true");
  });

  it("shows the page with the signed-in user's email (S1-AC2)", async () => {
    installFakeSupabase(fakeSession("recruiter@example.com"));
    renderProtectedPage();

    expect(await screen.findByText("Protected content")).toBeDefined();
    expect(screen.getAllByText("recruiter@example.com").length).toBeGreaterThan(0);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("gives the trimmed full name from the session's user metadata (S1-B19, D-66)", async () => {
    installFakeSupabase(fakeSession("recruiter@example.com", "token-1", "  Sara Lindqvist "));
    renderProtectedPage();

    expect(await screen.findByText("Sara Lindqvist")).toBeDefined();
  });

  it("gives no full name for an account without one, or with a blank one (S1-E22)", async () => {
    installFakeSupabase(fakeSession("recruiter@example.com", "token-1", "   "));
    renderProtectedPage();

    expect(await screen.findByText("No name")).toBeDefined();
  });

  it("logs out in this browser only and goes to the plain login page (S1-B10, S1-AC3)", async () => {
    const supabase = installFakeSupabase(fakeSession());
    renderProtectedPage();
    await screen.findByText("Protected content");

    fireEvent.click(screen.getAllByRole("button", { name: "Log out" })[0]);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(screen.queryByText("Protected content")).toBeNull();
  });

  it("sends the tab to login with the expired notice when the session ends elsewhere (S1-E1, S1-E10)", async () => {
    const supabase = installFakeSupabase(fakeSession());
    renderProtectedPage();
    await screen.findByText("Protected content");

    // Another tab logged out, or the session could no longer be renewed.
    act(() => supabase.changeSession(null, "SIGNED_OUT"));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(
        "/login?reason=expired&next=%2Froles%2Fabc%3Fpage%3D2",
      ),
    );
    expect(screen.queryByText("Protected content")).toBeNull();
  });
});
