import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
} from "@supabase/supabase-js";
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

const VALID_PASSWORD = "Quiet-Ledger42";
const REQUIREMENTS = "Password must meet all the requirements below.";
const TOO_LONG = "Password is too long.";
const DESCRIPTION =
  "Password must have at least 8 characters, a lowercase letter, an uppercase letter, a number and a symbol.";

function signUpButton() {
  return screen.getByRole("button", { name: "Sign up" }) as HTMLButtonElement;
}

function typePassword(password: string) {
  fireEvent.change(passwordInput(), { target: { value: password } });
}

// The texts the password field is described by, in order (error, description, checklist).
function passwordDescriptions(): string[] {
  const ids = (passwordInput().getAttribute("aria-describedby") ?? "").split(" ");
  return ids.map((id) => document.getElementById(id)?.textContent ?? "");
}

function ruleStates(): string[] {
  const list = screen.getByRole("list", { name: "Password requirements" });
  return Array.from(list.querySelectorAll("li"), (line) => line.getAttribute("data-state") ?? "");
}

function liveSummary() {
  return document.querySelector('[aria-live="polite"]');
}

const VALID_NAME = "Sara Lindqvist";

function fullNameInput() {
  return screen.getByLabelText("Full name") as HTMLInputElement;
}

// Sign up also needs a valid full name, so the tests of the other fields are not blocked by it.
function fillAndSubmit(email: string, password: string, buttonName: string, fullName = VALID_NAME) {
  if (screen.queryByLabelText("Full name")) {
    fireEvent.change(fullNameInput(), { target: { value: fullName } });
  }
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
  it("shows the design copy and links to log in", () => {
    render(<AuthScreen mode="signup" />);

    expect(screen.getByRole("heading", { level: 1, name: "Create your account" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
  });

  it("rejects a short password with a clear message and focuses it (S1-AC4)", () => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", "Ab1!def", "Sign up");

    expect(passwordDescriptions()[0]).toBe(REQUIREMENTS);
    expect(document.activeElement).toBe(passwordInput());
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it("lands on the dashboard after signing up (S1-B3, S1-AC1)", async () => {
    supabase.auth.signUp.mockImplementationOnce(async () => {
      supabase.changeSession(fakeSession(), "SIGNED_IN");
      return { data: { session: fakeSession(), user: { id: "u-1" } }, error: null };
    });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/roles"));
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: "recruiter@example.com",
      password: VALID_PASSWORD,
      options: { data: { full_name: VALID_NAME } },
    });
  });

  it("points to log in when the email already has an account (S1-AC5, S1-E3)", async () => {
    supabase.auth.signUp.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: new AuthApiError("User already registered", 422, "user_already_exists"),
    });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up");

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

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up");

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Something went wrong. Please try again.",
    );
  });
});

describe("Sign up password rules: no request while invalid (S1-B11, S1-AC18, S1-AC22)", () => {
  it.each([
    ["no lowercase letter", "AB1!CDEF"],
    ["no uppercase letter", "ab1!cdef"],
    ["no number", "Ab!cdefg"],
    ["no symbol", "Ab1cdefg"],
    ["7 characters", "Ab1!def"],
    ["the password that started this change", "12345678"],
    ["an empty field", ""],
  ])("%s: field error, checklist in the error tone, focus, no request", (_, password) => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", password, "Sign up");

    expect(passwordDescriptions()[0]).toBe(REQUIREMENTS);
    expect(passwordInput().getAttribute("aria-invalid")).toBe("true");
    expect(ruleStates().some((state) => state === "failed")).toBe(true);
    expect(ruleStates().every((state) => state !== "pending")).toBe(true);
    expect(document.activeElement).toBe(passwordInput());
    expect(signUpButton().disabled).toBe(false);
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('rejects "Aa1!" + 35 "é" (74 bytes) with its own message and sends nothing', () => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", "Aa1!" + "é".repeat(35), "Sign up");

    expect(passwordDescriptions()[0]).toBe(TOO_LONG);
    expect(document.activeElement).toBe(passwordInput());
    expect(signUpButton().disabled).toBe(false);
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('sends "Aa1!" + 34 "é" (72 bytes) unchanged (S1-E17)', async () => {
    supabase.auth.signUp.mockResolvedValueOnce({ data: { session: {}, user: {} }, error: null });
    render(<AuthScreen mode="signup" />);
    const atLimit = "Aa1!" + "é".repeat(34);

    fillAndSubmit("recruiter@example.com", atLimit, "Sign up");

    await waitFor(() =>
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: "recruiter@example.com",
        password: atLimit,
        options: { data: { full_name: VALID_NAME } },
      }),
    );
  });

  it("sends a password with spaces, untrimmed (S1-E15)", async () => {
    supabase.auth.signUp.mockResolvedValueOnce({ data: { session: {}, user: {} }, error: null });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", " Ab1!de ", "Sign up");

    await waitFor(() =>
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: "recruiter@example.com",
        password: " Ab1!de ",
        options: { data: { full_name: VALID_NAME } },
      }),
    );
  });

  it.each([
    ["é as the only lowercase letter (S1-E14)", "ABC1!éèê"],
    ["a space as the only symbol (S1-E15)", "Abcdef1 "],
    ["€ as the only symbol (S1-E16)", "Abcdef1€"],
  ])("does not send %s", (_, password) => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", password, "Sign up");

    expect(passwordDescriptions()[0]).toBe(REQUIREMENTS);
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });
});

describe("Sign up password checklist (S1-B12, S1-B13, S1-AC19)", () => {
  it("is hidden on an empty field, but the hidden description is always linked", () => {
    render(<AuthScreen mode="signup" />);

    expect(screen.queryByRole("list", { name: "Password requirements" })).toBeNull();
    expect(passwordDescriptions()).toEqual([DESCRIPTION]);
  });

  it("appears on the first character, with one line per rule and its state", () => {
    render(<AuthScreen mode="signup" />);

    typePassword("a");

    const list = screen.getByRole("list", { name: "Password requirements" });
    expect(Array.from(list.querySelectorAll("li"), (line) => line.textContent)).toEqual([
      "At least 8 characters, not met",
      "One lowercase letter (a-z), met",
      "One uppercase letter (A-Z), not met",
      "One number (0-9), not met",
      "One symbol (for example ! @ # $), not met",
    ]);
    expect(ruleStates()).toEqual(["pending", "met", "pending", "pending", "pending"]);
    expect(passwordDescriptions()).toEqual([DESCRIPTION, list.textContent]);
  });

  it("updates on every change and hides again when the field is emptied", () => {
    render(<AuthScreen mode="signup" />);

    typePassword("ab1");
    expect(ruleStates()).toEqual(["pending", "met", "pending", "met", "pending"]);
    typePassword(VALID_PASSWORD);
    expect(ruleStates()).toEqual(["met", "met", "met", "met", "met"]);
    typePassword("");

    expect(screen.queryByRole("list", { name: "Password requirements" })).toBeNull();
    expect(passwordDescriptions()).toEqual([DESCRIPTION]);
  });

  it("checks a pasted or autofilled value at once (S1-E18)", () => {
    render(<AuthScreen mode="signup" />);

    // A paste or a password manager sets the whole value in one change event.
    typePassword(VALID_PASSWORD);

    expect(ruleStates()).toEqual(["met", "met", "met", "met", "met"]);
  });

  it("is shown after a failed submit even with an empty field", () => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", "", "Sign up");

    expect(screen.getByRole("list", { name: "Password requirements" })).toBeDefined();
    expect(ruleStates()).toEqual(["failed", "failed", "failed", "failed", "failed"]);
  });
});

describe("Sign up password errors follow the password after a failed submit (S1-B15, S1-AC25)", () => {
  it("drops the requirements error once every rule is met, and keeps the error tone", () => {
    render(<AuthScreen mode="signup" />);
    fillAndSubmit("recruiter@example.com", "Ab1def", "Sign up");

    typePassword("Ab1defg");
    expect(passwordDescriptions()[0]).toBe(REQUIREMENTS);
    expect(ruleStates()).toEqual(["failed", "met", "met", "met", "failed"]);

    typePassword("Ab1!defg");
    expect(passwordInput().getAttribute("aria-invalid")).toBeNull();
    expect(passwordDescriptions()[0]).toBe(DESCRIPTION);
  });

  it("drops the too-long error once the password fits, and does not bring it back while typing", () => {
    render(<AuthScreen mode="signup" />);
    fillAndSubmit("recruiter@example.com", "Aa1!" + "é".repeat(35), "Sign up");

    typePassword("Aa1!" + "é".repeat(34));
    expect(passwordInput().getAttribute("aria-invalid")).toBeNull();

    typePassword("Aa1!" + "é".repeat(36));
    expect(passwordInput().getAttribute("aria-invalid")).toBeNull();
  });

  it("shows no password error while typing before the first submit", () => {
    render(<AuthScreen mode="signup" />);

    typePassword("ab");

    expect(passwordInput().getAttribute("aria-invalid")).toBeNull();
    expect(ruleStates()).toEqual(["pending", "met", "pending", "pending", "pending"]);
  });
});

describe("Sign up when Supabase refuses the password (S1-AC23, S1-E20)", () => {
  it("shows the field error, keeps the email, clears the password, shows every rule failed", async () => {
    supabase.auth.signUp.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: new AuthWeakPasswordError("Password is known to be weak", 422, ["characters"]),
    });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up");

    await waitFor(() => expect(passwordDescriptions()[0]).toBe(REQUIREMENTS));
    expect(emailInput().value).toBe("recruiter@example.com");
    expect(passwordInput().value).toBe("");
    expect(ruleStates()).toEqual(["failed", "failed", "failed", "failed", "failed"]);
    expect(document.activeElement).toBe(passwordInput());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Sign up live summary for screen readers (S1-B14, S1-AC24)", () => {
  it("speaks when the field loses focus, with the count, total, and what is missing", async () => {
    render(<AuthScreen mode="signup" />);

    typePassword("ab1");
    expect(liveSummary()?.textContent).toBe("");
    fireEvent.blur(passwordInput());

    await waitFor(() =>
      expect(liveSummary()?.textContent).toBe(
        "2 of 5 password requirements met. Still needed: at least 8 characters, one uppercase letter, one symbol.",
      ),
    );
  });

  it("speaks on submit, also when every rule is met", async () => {
    supabase.auth.signUp.mockReturnValueOnce(new Promise(() => {}));
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up");

    await waitFor(() =>
      expect(liveSummary()?.textContent).toBe("All password requirements met."),
    );
  });

  it("does not speak while typing", async () => {
    render(<AuthScreen mode="signup" />);

    typePassword("a");
    typePassword("ab");
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(liveSummary()?.textContent).toBe("");
  });
});

describe("Log in shows and checks no password rule (S1-B11, S1-E19)", () => {
  it("has no checklist, no hidden description, and no live summary", () => {
    render(<AuthScreen mode="login" />);

    typePassword("a");
    fireEvent.blur(passwordInput());

    expect(screen.queryByRole("list", { name: "Password requirements" })).toBeNull();
    expect(passwordInput().getAttribute("aria-describedby")).toBeNull();
    expect(liveSummary()).toBeNull();
  });

  it("sends a password that breaks the Sign up rules", async () => {
    supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: { session: {} }, error: null });
    render(<AuthScreen mode="login" />);

    fillAndSubmit("recruiter@example.com", "12345678", "Log in");

    await waitFor(() =>
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: "recruiter@example.com",
        password: "12345678",
      }),
    );
  });

  it("ignores a weak-password notice in a successful login response", async () => {
    supabase.auth.signInWithPassword.mockImplementationOnce(async () => {
      supabase.changeSession(fakeSession(), "SIGNED_IN");
      return {
        data: {
          session: fakeSession(),
          weakPassword: { reasons: ["characters"], message: "Weak" },
        },
        error: null,
      };
    });
    render(<AuthScreen mode="login" />);

    fillAndSubmit("recruiter@example.com", "12345678", "Log in");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/roles"));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Sign up full name (S1-B16, S1-AC26, S1-AC27, S1-E21)", () => {
  const MISSING = "Enter your full name.";
  const LENGTH = "Your name must be between 2 and 80 characters.";
  const CHARACTERS = "Use letters, spaces, hyphens or apostrophes only.";

  function fullNameError(): string | null {
    const id = fullNameInput().getAttribute("aria-describedby");
    return id ? (document.getElementById(id)?.textContent ?? null) : null;
  }

  function typeFullName(fullName: string) {
    fireEvent.change(fullNameInput(), { target: { value: fullName } });
  }

  function succeedOnSignUp() {
    supabase.auth.signUp.mockResolvedValueOnce({ data: { session: {}, user: {} }, error: null });
  }

  it("is the first field, above Email, with the name autocomplete and the design placeholder", () => {
    render(<AuthScreen mode="signup" />);

    const inputs = Array.from(document.querySelectorAll("form input"));
    expect(inputs[0]).toBe(fullNameInput());
    expect(inputs[1]).toBe(emailInput());
    expect(fullNameInput().getAttribute("autocomplete")).toBe("name");
    expect(fullNameInput().getAttribute("placeholder")).toBe("e.g. Sara Lindqvist");
    expect(fullNameInput().getAttribute("maxlength")).toBeNull();
  });

  it.each([
    ["empty", "", MISSING],
    ["spaces only", "   ", MISSING],
    ["1 character", "S", LENGTH],
    ["1 character with spaces around it", "  S  ", LENGTH],
    ["81 characters", "a".repeat(81), LENGTH],
    ['"Jane2"', "Jane2", CHARACTERS],
    ['"J. Smith"', "J. Smith", CHARACTERS],
  ])("%s: field error on submit, focus, no request", (_, fullName, message) => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up", fullName);

    expect(fullNameError()).toBe(message);
    expect(fullNameInput().getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(fullNameInput());
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it.each([
    ["2 characters", "Al", "Al"],
    ["80 characters", "a".repeat(80), "a".repeat(80)],
    ["80 characters with spaces around them, trimmed", `  ${"a".repeat(80)}  `, "a".repeat(80)],
    ["José O’Brien-Smith", "José O’Brien-Smith", "José O’Brien-Smith"],
    ["Anne-Marie d'Arc", "Anne-Marie d'Arc", "Anne-Marie d'Arc"],
    ["a name in Arabic letters", "ليلى أحمد", "ليلى أحمد"],
  ])("accepts %s and sends it to Supabase under full_name", async (_, fullName, saved) => {
    succeedOnSignUp();
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up", fullName);

    await waitFor(() =>
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: "recruiter@example.com",
        password: VALID_PASSWORD,
        options: { data: { full_name: saved } },
      }),
    );
    expect(fullNameError()).toBeNull();
  });

  it("is checked when the field loses focus, never while typing", () => {
    render(<AuthScreen mode="signup" />);

    typeFullName("S");
    expect(fullNameError()).toBeNull();

    fireEvent.blur(fullNameInput());
    expect(fullNameError()).toBe(LENGTH);
  });

  it("drops a shown error as soon as the name is valid, and shows no new one until blur", () => {
    render(<AuthScreen mode="signup" />);
    typeFullName("S");
    fireEvent.blur(fullNameInput());

    typeFullName("Sa");
    expect(fullNameError()).toBeNull();
    expect(fullNameInput().getAttribute("aria-invalid")).toBeNull();

    typeFullName("Sa2");
    expect(fullNameError()).toBeNull();
    fireEvent.blur(fullNameInput());
    expect(fullNameError()).toBe(CHARACTERS);
  });

  it("keeps a shown error while the name is still invalid, even if the reason changes", () => {
    render(<AuthScreen mode="signup" />);
    typeFullName("S");
    fireEvent.blur(fullNameInput());

    typeFullName("S2");

    expect(fullNameError()).toBe(LENGTH);
  });

  it("focuses the first invalid field in screen order", () => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example", "", "Sign up", "");

    expect(document.activeElement).toBe(fullNameInput());
    expect(emailInput().getAttribute("aria-invalid")).toBe("true");
    expect(passwordInput().getAttribute("aria-invalid")).toBe("true");
  });

  it("announces only the password summary on submit (S1-B14)", async () => {
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up", "");

    await waitFor(() =>
      expect(liveSummary()?.textContent).toBe("All password requirements met."),
    );
  });

  it("is read-only while the request runs", async () => {
    supabase.auth.signUp.mockReturnValueOnce(new Promise(() => {}));
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up");

    await waitFor(() => expect(signUpButton().disabled).toBe(true));
    expect(fullNameInput().readOnly).toBe(true);
  });
});

describe("The full name reaches Supabase only (S1-B17, S1-AC28)", () => {
  it("is in no request to our API and in no address", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network"));
    supabase.auth.signUp.mockImplementationOnce(async () => {
      supabase.changeSession(fakeSession(), "SIGNED_IN");
      return { data: { session: fakeSession(), user: { id: "u-1" } }, error: null };
    });
    render(<AuthScreen mode="signup" />);

    fillAndSubmit("recruiter@example.com", VALID_PASSWORD, "Sign up", "Sara Lindqvist");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/roles"));
    const sentToOurApi = fetchSpy.mock.calls.map(([input, init]) => `${String(input)} ${String(init?.body ?? "")}`);
    expect(sentToOurApi.some((request) => request.includes("Sara"))).toBe(false);
    expect(router.replace.mock.calls.flat().some((path) => String(path).includes("Sara"))).toBe(false);
    fetchSpy.mockRestore();
  });

  it("is not asked for or sent on Log in", async () => {
    supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: { session: {} }, error: null });
    render(<AuthScreen mode="login" />);

    expect(screen.queryByLabelText("Full name")).toBeNull();
    fillAndSubmit("recruiter@example.com", "secret", "Log in");

    await waitFor(() =>
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: "recruiter@example.com",
        password: "secret",
      }),
    );
  });
});

describe("Brand lockup (S1-B20, D-77)", () => {
  it.each(["login", "signup"] as const)("%s shows the lens lockup, hidden from screen readers", (mode) => {
    render(<AuthScreen mode={mode} />);

    const lens = document.querySelector("svg.tl-lens-sweep");
    expect(lens).not.toBeNull();
    expect(lens?.closest('[aria-hidden="true"]')?.textContent).toBe("TalentLens");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
