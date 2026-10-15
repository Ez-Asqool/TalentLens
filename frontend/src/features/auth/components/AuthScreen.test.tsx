import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSession, installFakeSupabase, type FakeSupabase } from "@/test/fakeSupabase";
import { AuthScreen } from "./AuthScreen";

const router = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/supabase/client", async () => {
  const { fakeSupabaseClient } = await import("@/test/fakeSupabase");
  return { getSupabaseClient: fakeSupabaseClient };
});

let supabase: FakeSupabase;

beforeEach(() => {
  supabase = installFakeSupabase(null);
});

function emailInput() {
  return screen.getByLabelText("Email") as HTMLInputElement;
}

function passwordInput() {
  return screen.getByLabelText("Password") as HTMLInputElement;
}

function fillAndSubmit(email: string, password: string, buttonName: string) {
  fireEvent.change(emailInput(), { target: { value: email } });
  fireEvent.change(passwordInput(), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: buttonName }));
}

// A request that stays open until the test settles it.
function pendingResult<Result>() {
  let settle: (result: Result) => void = () => {};
  const promise = new Promise<Result>((resolve) => {
    settle = resolve;
  });
  return { promise, settle };
}

describe("Log in", () => {
  it("shows the design copy and links to sign up", () => {
    render(<AuthScreen mode="login" />);

    expect(screen.getByRole("heading", { level: 1, name: "Welcome back" })).toBeDefined();
    expect(screen.getByText("Log in to your TalentLens workspace.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Sign up" }).getAttribute("href")).toBe("/signup");
  });

  it("shows inline field errors, links them to the fields, and focuses the first (NFR-23)", () => {
    render(<AuthScreen mode="login" />);

    fillAndSubmit("recruiter@example", "", "Log in");

    const email = emailInput();
    expect(email.getAttribute("aria-invalid")).toBe("true");
    const emailMessage = document.getElementById(email.getAttribute("aria-describedby") ?? "");
    expect(emailMessage?.textContent).toBe("Enter a valid email address.");
    const passwordMessage = document.getElementById(
      passwordInput().getAttribute("aria-describedby") ?? "",
    );
    expect(passwordMessage?.textContent).toBe("Enter your password.");
    expect(document.activeElement).toBe(email);
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("sends the trimmed, lowercased email to Supabase Auth (S1-E2)", async () => {
    supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: { session: {} }, error: null });
    render(<AuthScreen mode="login" />);

    fillAndSubmit("  Recruiter@Example.COM ", "secret", "Log in");

    await waitFor(() =>
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: "recruiter@example.com",
        password: "secret",
      }),
    );
  });

  it("disables the button and sends one request on a double click (S1-E6)", async () => {
    const request = pendingResult<unknown>();
    supabase.auth.signInWithPassword.mockReturnValueOnce(request.promise);
    render(<AuthScreen mode="login" />);

    fillAndSubmit("recruiter@example.com", "secret", "Log in");
    const button = screen.getByRole("button", { name: "Log in" }) as HTMLButtonElement;
    fireEvent.click(button);
    fireEvent.submit(button.closest("form") as HTMLFormElement);

    await waitFor(() => expect(button.disabled).toBe(true));
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toBe("Logging in");
    expect(emailInput().readOnly).toBe(true);

    await act(async () => request.settle({ data: { session: {} }, error: null }));
  });

  it("shows the same generic message for wrong credentials (S1-AC6, S1-E4)", async () => {
    supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null },
      error: new AuthApiError("Invalid login credentials", 400, "invalid_credentials"),
    });
    render(<AuthScreen mode="login" />);

    fillAndSubmit("recruiter@example.com", "wrong-password", "Log in");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Invalid email or password");
    expect((screen.getByRole("button", { name: "Log in" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("shows the rate limit message (S1-E5)", async () => {
    supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null },
      error: new AuthApiError("Too many requests", 429, "over_request_rate_limit"),
    });
    render(<AuthScreen mode="login" />);

    fillAndSubmit("recruiter@example.com", "secret", "Log in");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Too many attempts. Try again later.",
    );
  });

  it("keeps the email and clears the password after a network error (S1-E7)", async () => {
    supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null },
      error: new AuthRetryableFetchError("Failed to fetch", 0),
    });
    render(<AuthScreen mode="login" />);

    fillAndSubmit("recruiter@example.com", "secret", "Log in");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Something went wrong. Please try again.");
    expect(emailInput().value).toBe("recruiter@example.com");
    expect(passwordInput().value).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(passwordInput());
  });

  it("shows the session expired notice as a status message (S1-E1)", () => {
    render(<AuthScreen mode="login" showExpiredNotice />);

    const notices = screen.getAllByRole("status");
    expect(notices.some((notice) => notice.textContent === "Your session expired. Log in to continue.")).toBe(true);
  });

  it("returns to the protected page after logging in (S1-B3, S1-AC7)", async () => {
    supabase.auth.signInWithPassword.mockImplementationOnce(async () => {
      supabase.changeSession(fakeSession(), "SIGNED_IN");
      return { data: { session: fakeSession() }, error: null };
    });
    render(<AuthScreen mode="login" nextPath="/roles/abc?page=2" />);

    fillAndSubmit("recruiter@example.com", "secret", "Log in");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/roles/abc?page=2"));
  });

  it("goes to the dashboard instead of an address outside the app", async () => {
    supabase.auth.signInWithPassword.mockImplementationOnce(async () => {
      supabase.changeSession(fakeSession(), "SIGNED_IN");
      return { data: { session: fakeSession() }, error: null };
    });
    render(<AuthScreen mode="login" nextPath="https://evil.example" />);

    fillAndSubmit("recruiter@example.com", "secret", "Log in");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/roles"));
  });

  it("sends a logged-in user to the dashboard (S1-B7, S1-AC8)", async () => {
    installFakeSupabase(fakeSession());
    render(<AuthScreen mode="login" />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/roles"));
  });
});

describe("Sign up", () => {
  it("shows the design copy, the password helper, and links to log in", () => {
    render(<AuthScreen mode="signup" />);

    expect(screen.getByRole("heading", { level: 1, name: "Create your account" })).toBeDefined();
    const helperId = passwordInput().getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(helperId)?.textContent).toBe("At least 8 characters");
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
  });

  it("rejects a short password with a clear message and focuses it (S1-AC4)", () => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", "short1", "Sign up");

    const password = passwordInput();
    const messageId = password.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(messageId)?.textContent).toBe(
      "Password must be at least 8 characters.",
    );
    expect(document.activeElement).toBe(password);
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it("points to log in when the email already has an account (S1-AC5, S1-E3)", async () => {
    supabase.auth.signUp.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: new AuthApiError("User already registered", 422, "user_already_exists"),
    });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", "long-enough", "Sign up");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("An account with this email already exists. Log in instead.");
    expect(screen.getAllByRole("link", { name: "Log in" })[0].getAttribute("href")).toBe("/login");
  });

  it("shows the unexpected error when no session comes back (email confirmation on)", async () => {
    supabase.auth.signUp.mockResolvedValueOnce({
      data: { session: null, user: { id: "u-1" } },
      error: null,
    });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", "long-enough", "Sign up");

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Something went wrong. Please try again.",
    );
  });

  it("lands on the dashboard after signing up (S1-B3, S1-AC1)", async () => {
    supabase.auth.signUp.mockImplementationOnce(async () => {
      supabase.changeSession(fakeSession(), "SIGNED_IN");
      return { data: { session: fakeSession(), user: { id: "u-1" } }, error: null };
    });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", "long-enough", "Sign up");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/roles"));
  });
});
