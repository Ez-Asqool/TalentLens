import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShellContext } from "@/components/ShellContext";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import { publicLinkFor } from "@/lib/publicLink";
import type { RoleSummary } from "../types";
import { RolesDashboard } from "./RolesDashboard";

const api = vi.hoisted(() => ({ listRoles: vi.fn() }));
vi.mock("../api", () => api);

const clipboard = { writeText: vi.fn() };

const FULL_NAME = "Sara Lindqvist";

function summary(overrides: Partial<RoleSummary>): RoleSummary {
  return {
    id: "role",
    title: "Role",
    createdAt: "2026-10-02T09:30:00Z",
    status: "accepting",
    candidateCount: 0,
    maxApplications: 50,
    applicationsLeft: null,
    publicToken: "token",
    ...overrides,
  };
}

// The page as the shell shows it: the shell context with the account's name, and the toast stack.
function renderDashboard(fullName: string | null = FULL_NAME) {
  const shell = { refresh: () => {}, hidePlace: () => () => {}, fullName };
  function Shell({ children }: { children: ReactNode }) {
    return (
      <ShellContext.Provider value={shell}>
        <ToastStackProvider>{children}</ToastStackProvider>
      </ShellContext.Provider>
    );
  }
  return render(<RolesDashboard />, { wrapper: Shell });
}

const ACCEPTING = summary({ id: "a", title: "Product Designer", candidateCount: 3, publicToken: "tok-a" });
const PAUSED = summary({ id: "p", title: "Support Lead", status: "disabled", candidateCount: 4, maxApplications: 40 });
const FULL = summary({ id: "f", title: "Data Analyst", status: "full", candidateCount: 50 });

beforeEach(() => {
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
  clipboard.writeText.mockReset();
  api.listRoles.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RolesDashboard (S2-B1)", () => {
  it("lists the roles in the order received, newest first, with status, counter and N left (S2-AC9, S2-AC27)", async () => {
    api.listRoles.mockResolvedValue([
      summary({ id: "a", title: "Product Designer", candidateCount: 47, applicationsLeft: 3 }),
      summary({ id: "b", title: "Data Analyst", candidateCount: 50, status: "full" }),
      summary({ id: "c", title: "Support Lead", status: "disabled", candidateCount: 12, maxApplications: 40 }),
    ]);

    renderDashboard();

    const rows = await screen.findAllByRole("link", { name: /applications/ });
    expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual([
      "Product Designer. Accepting. 47 of 50 applications, 3 left. Created 2 Oct 2026.",
      "Data Analyst. Full. 50 of 50 applications. Created 2 Oct 2026.",
      "Support Lead. Paused. 12 of 40 applications. Created 2 Oct 2026.",
    ]);
    expect(rows[0].getAttribute("href")).toBe("/roles/a");
    expect(screen.getByText("3 of 5 roles")).toBeTruthy();
    expect(screen.getByText("3 left")).toBeTruthy();
  });

  it("shows the empty state with Create role", async () => {
    api.listRoles.mockResolvedValue([]);

    renderDashboard();

    expect(await screen.findByText("Create your first role")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Create role" }).getAttribute("href")).toBe("/roles/new");
  });

  it("shows the error state and loads again on Try again", async () => {
    api.listRoles.mockRejectedValueOnce(new ApiError("network")).mockResolvedValueOnce([]);

    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Create your first role")).toBeTruthy();
  });

  it("disables Create role with an explanation at the maximum (S2-B3)", async () => {
    api.listRoles.mockResolvedValue(
      ["a", "b", "c", "d", "e"].map((id) => summary({ id, title: `Role ${id}` })),
    );

    renderDashboard();

    const create = await screen.findByRole("button", { name: "Create role" });
    expect(create.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText("You’re using all 5 roles. Delete a role to make room for a new one.")).toBeTruthy();
  });
});

describe("RolesDashboard greeting (S1-B18)", () => {
  it.each([
    ["04:59", 4, 59, "Good evening, Sara"],
    ["05:00", 5, 0, "Good morning, Sara"],
    ["11:59", 11, 59, "Good morning, Sara"],
    ["12:00", 12, 0, "Good afternoon, Sara"],
    ["17:59", 17, 59, "Good afternoon, Sara"],
    ["18:00", 18, 0, "Good evening, Sara"],
  ])("at %s local time the h1 reads the greeting (S1-AC29)", async (_label, hour, minute, greeting) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 4, hour, minute));
    api.listRoles.mockResolvedValue([ACCEPTING]);

    renderDashboard();

    expect(await screen.findByRole("heading", { level: 1, name: greeting })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("says Welcome back to an account without a full name (S1-AC30)", async () => {
    api.listRoles.mockResolvedValue([ACCEPTING]);

    renderDashboard(null);

    expect(await screen.findByRole("heading", { level: 1, name: "Welcome back" })).toBeTruthy();
    expect(screen.queryByText(/Good (morning|afternoon|evening)/)).toBeNull();
  });

  it("never sends or logs the name: the only request is the roles list, without arguments (S1-AC28, S2-AC32)", async () => {
    const logged = vi.fn();
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation(logged);
    }
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    clipboard.writeText.mockResolvedValue(undefined);
    api.listRoles.mockResolvedValue([ACCEPTING, PAUSED]);

    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "Copy link for Product Designer" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy link for Support Lead" }));
    await screen.findByText("Link copied");

    expect(api.listRoles).toHaveBeenCalledTimes(1);
    expect(api.listRoles).toHaveBeenCalledWith();
    expect(fetchSpy).not.toHaveBeenCalled();
    const everythingSent = JSON.stringify([logged.mock.calls, clipboard.writeText.mock.calls]);
    expect(everythingSent).not.toContain("Sara");
  });
});

describe("RolesDashboard summary cards (S2-B19)", () => {
  it("shows 2 Accepting, 1 Paused, 1 Full and 7 candidates from the list itself, in that order (S2-AC32)", async () => {
    api.listRoles.mockResolvedValue([
      ACCEPTING,
      summary({ id: "b", title: "Engineer", candidateCount: 0 }),
      summary({ id: "c", title: "Support Lead", status: "disabled", candidateCount: 2 }),
      summary({ id: "d", title: "Data Analyst", status: "full", candidateCount: 2, maxApplications: 2 }),
    ]);

    renderDashboard();

    const cards = within(await screen.findByRole("list", { name: "Summary" })).getAllByRole("listitem");
    expect(cards.map((card) => card.textContent)).toEqual([
      "Accepting roles2",
      "Paused roles1",
      "Full roles1",
      "Candidates7",
    ]);
    expect(api.listRoles).toHaveBeenCalledTimes(1);
  });

  it("shows Paused, not Full, in the row of a role that is paused and full (S2-AC10)", async () => {
    // The backend derives the status: paused wins over full (S2-B1).
    api.listRoles.mockResolvedValue([summary({ ...PAUSED, candidateCount: 40, maxApplications: 40 })]);

    renderDashboard();

    const link = await screen.findByRole("link", { name: /^Support Lead/ });
    expect(link.getAttribute("aria-label")).toContain("Support Lead. Paused. 40 of 40 applications.");
    const row = link.closest("li") as HTMLElement;
    expect(within(row).getByText("Paused")).toBeTruthy();
    expect(within(row).queryByText("Full")).toBeNull();
  });

  it("says Paused for a disabled role in its row (S2-B18, S2-AC31)", async () => {
    api.listRoles.mockResolvedValue([PAUSED]);

    renderDashboard();

    const row = (await screen.findByRole("link", { name: /^Support Lead/ })).closest("li");
    expect(within(row as HTMLElement).getByText("Paused")).toBeTruthy();
    expect(screen.queryByText(/disabled/i)).toBeNull();
  });
});

describe("RolesDashboard Copy link (S2-B20, S2-AC33)", () => {
  it("copies an Accepting role's public link, the same link as the role page, and says so", async () => {
    clipboard.writeText.mockResolvedValue(undefined);
    api.listRoles.mockResolvedValue([ACCEPTING]);

    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "Copy link for Product Designer" }));

    expect(await screen.findByText("Link copied")).toBeTruthy();
    expect(clipboard.writeText).toHaveBeenCalledWith(publicLinkFor("tok-a"));
    expect(publicLinkFor("tok-a")).toBe(`${window.location.origin}/apply/tok-a`);
    expect(screen.getByText(publicLinkFor("tok-a"))).toBeTruthy();
  });

  it("copies nothing for a Paused role and says why", async () => {
    api.listRoles.mockResolvedValue([PAUSED]);

    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "Copy link for Support Lead" }));

    expect(await screen.findByText("Support Lead isn’t accepting applications")).toBeTruthy();
    expect(
      screen.getByText("Its link is turned off, so nothing was copied. You can turn it on from the role page."),
    ).toBeTruthy();
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it("copies nothing for a Full role and says why, with its maximum", async () => {
    api.listRoles.mockResolvedValue([FULL]);

    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "Copy link for Data Analyst" }));

    expect(await screen.findByText("Data Analyst is full")).toBeTruthy();
    expect(
      screen.getByText(
        "It reached its maximum of 50 applications, so nothing was copied. You can raise the maximum in Edit role.",
      ),
    ).toBeTruthy();
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it("does not open the role: the click never reaches the row link", async () => {
    clipboard.writeText.mockResolvedValue(undefined);
    api.listRoles.mockResolvedValue([ACCEPTING]);
    renderDashboard();
    const rowLink = await screen.findByRole("link", { name: /^Product Designer/ });
    const linkClicked = vi.fn();
    rowLink.addEventListener("click", linkClicked);
    const addressBefore = window.location.href;

    const copy = screen.getByRole("button", { name: "Copy link for Product Designer" });
    fireEvent.click(copy);
    await screen.findByText("Link copied");

    expect(rowLink.contains(copy)).toBe(false);
    expect(linkClicked).not.toHaveBeenCalled();
    expect(window.location.href).toBe(addressBefore);
  });

  it("shows an error toast when the browser blocks the clipboard, and keeps the list", async () => {
    clipboard.writeText.mockRejectedValue(new Error("blocked"));
    api.listRoles.mockResolvedValue([ACCEPTING]);

    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "Copy link for Product Designer" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Couldn’t copy the link");
    expect(alert.textContent).toContain("Open the role to copy it from its page.");
    expect(screen.getByRole("link", { name: /^Product Designer/ })).toBeTruthy();
  });
});

describe("RolesDashboard states (S2 UI states, UI-B10)", () => {
  it("loading: one busy h1, skeleton cards and rows, and Create role in the header", async () => {
    api.listRoles.mockReturnValue(new Promise(() => {}));

    renderDashboard();

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].getAttribute("aria-busy")).toBe("true");
    expect(headings[0].textContent).toBe("Loading");
    expect(screen.getByRole("status").textContent).toBe("Loading roles…");
    expect(screen.queryByRole("list", { name: "Summary" })).toBeNull();
    // The skeleton covers all four cards, hidden from screen readers (S2 UI states).
    const skeletonCards = document.querySelectorAll("ul[aria-label='Summary'][aria-hidden='true'] > li");
    expect(skeletonCards).toHaveLength(4);
    expect(screen.getByRole("link", { name: "Create role" }).getAttribute("href")).toBe("/roles/new");
  });

  it("empty: the usage line, three steps, one Create role inside the block, no summary cards", async () => {
    api.listRoles.mockResolvedValue([]);

    renderDashboard();

    await screen.findByText("Create your first role");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByText("0 of 5 roles")).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "How it works" })).getAllByRole("listitem").map((step) => step.textContent)).toEqual([
      "1Create a role",
      "2Share the link",
      "3Get AI evaluations",
    ]);
    expect(screen.getAllByRole("link", { name: "Create role" })).toHaveLength(1);
    expect(screen.getByText("You can have up to 5 roles.")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Summary" })).toBeNull();
  });

  it("error: the greeting h1, the alert with Try again, no summary cards and no Create role", async () => {
    api.listRoles.mockRejectedValue(new ApiError("network"));

    renderDashboard();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Roles couldn’t be loaded");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole("list", { name: "Summary" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Create role" })).toBeNull();
    expect(screen.queryByText(/of 5 roles/)).toBeNull();
  });

  it("5 of 5 with one Paused role: Create role is unavailable and explains itself (S2-B21, S2-AC34)", async () => {
    api.listRoles.mockResolvedValue([
      PAUSED,
      ...["a", "b", "c", "d"].map((id) => summary({ id, title: `Role ${id}` })),
    ]);

    renderDashboard();

    const create = await screen.findByRole("button", { name: "Create role" });
    const limitText = "You’re using all 5 roles. Delete a role to make room for a new one.";
    expect(create.getAttribute("title")).toBe(limitText);
    const note = document.getElementById(create.getAttribute("aria-describedby") ?? "");
    expect(note?.textContent).toBe(`5 of 5 roles · ${limitText}`);
    expect(screen.queryByRole("link", { name: "Create role" })).toBeNull();
  });
});
