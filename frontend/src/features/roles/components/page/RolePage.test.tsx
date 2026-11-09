import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import { COPIED_FEEDBACK_MILLISECONDS } from "@/lib/constants";
import { roleDetail } from "@/test/roleDetail";
import type { RoleDetail } from "../../types";
import { RolePage } from "./RolePage";
import styles from "./RolePageView.module.css";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const api = vi.hoisted(() => ({
  getRole: vi.fn(),
  setAcceptingApplications: vi.fn(),
  regeneratePublicToken: vi.fn(),
  deleteRole: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../../api", () => api);

const clipboard = { writeText: vi.fn() };

beforeEach(() => {
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
});

async function renderRole(role: RoleDetail) {
  api.getRole.mockResolvedValue(role);
  render(
    <ToastStackProvider>
      <RolePage roleId={role.id} />
    </ToastStackProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: role.title });
}

function linkCard() {
  return screen.getByRole("region", { name: "Public link" });
}

function applicationsCard() {
  return screen.getByRole("region", { name: "Applications" });
}

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((onResolve) => {
    resolve = onResolve;
  });
  return { promise, resolve };
}

describe("RolePage states", () => {
  it("shows the loading state, then the role (S2 UI states)", async () => {
    api.getRole.mockReturnValue(new Promise(() => {}));
    render(
      <ToastStackProvider>
        <RolePage roleId="role-1" />
      </ToastStackProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Loading role" }).getAttribute("aria-busy")).toBe("true");
  });

  it("shows details, criteria, version, counter and the section links (S2 Output)", async () => {
    await renderRole(roleDetail());

    expect(screen.getByText("Created 2 Oct 2026")).toBeTruthy();
    expect(screen.getByText("Version 2")).toBeTruthy();
    expect(screen.getByText("5 years")).toBeTruthy();
    expect(screen.getByText("Production ownership")).toBeTruthy();
    expect(within(applicationsCard()).getByText("38 of 50 applications")).toBeTruthy();
    const candidatesLink = screen.getByRole("link", { name: /Candidates/ });
    expect(candidatesLink.getAttribute("href")).toBe("/roles/role-1/candidates");
    expect(candidatesLink.textContent).toBe("Candidates 38");
    expect(screen.getByRole("link", { name: /History/ }).textContent).toContain("2 versions");
    // S6-AC1: the link opens the versions list (Spec 6).
    expect(screen.getByRole("link", { name: /History/ }).getAttribute("href")).toBe("/roles/role-1/history");
    expect(screen.getByRole("link", { name: /Edit/ }).getAttribute("href")).toBe("/roles/role-1/edit");
  });

  it("shows the public link of this app and copies it (S2-AC11, S2-B6)", async () => {
    clipboard.writeText.mockResolvedValue(undefined);
    await renderRole(roleDetail());
    const link = `${window.location.origin}/apply/k7Q2mX9pR4`;
    expect(within(linkCard()).getByText(link)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    await screen.findByRole("button", { name: "Link copied" });
    expect(clipboard.writeText).toHaveBeenCalledWith(link);
    expect(screen.getByText("The link is on your clipboard.")).toBeTruthy();
  });

  it("keeps Link copied for COPIED_FEEDBACK_MILLISECONDS, then shows Copy link again (CR-10)", async () => {
    vi.useFakeTimers();
    try {
      clipboard.writeText.mockResolvedValue(undefined);
      api.getRole.mockResolvedValue(roleDetail());
      render(
        <ToastStackProvider>
          <RolePage roleId="role-1" />
        </ToastStackProvider>,
      );
      await act(() => vi.advanceTimersByTimeAsync(0));

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(screen.getByRole("button", { name: "Link copied" })).toBeTruthy();

      await act(() => vi.advanceTimersByTimeAsync(COPIED_FEEDBACK_MILLISECONDS - 1));
      expect(screen.getByRole("button", { name: "Link copied" })).toBeTruthy();
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("tells the user when the browser blocks copying", async () => {
    clipboard.writeText.mockRejectedValue(new Error("blocked"));
    await renderRole(roleDetail());

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    await screen.findByText("Couldn’t copy the link");
    expect(screen.getByText("Select the link and copy it.")).toBeTruthy();
  });

  it("shows Paused with the link still shown", async () => {
    await renderRole(roleDetail({ acceptingApplications: false, status: "disabled" }));

    expect(within(linkCard()).getByText("Paused")).toBeTruthy();
    expect(within(linkCard()).getByText("Applications are turned off. The link shows the closed page.")).toBeTruthy();
    expect(within(linkCard()).getByText(/\/apply\/k7Q2mX9pR4$/)).toBeTruthy();
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
  });

  it.each([
    [50, 50],
    [60, 50], // S2-E12: the maximum was lowered below the count; N >= max is Full
  ])("shows Full at %i of %i (S2-B9)", async (count, maximum) => {
    await renderRole(roleDetail({ candidateCount: count, maxApplications: maximum, status: "full" }));

    expect(within(linkCard()).getByText("Full")).toBeTruthy();
    expect(within(applicationsCard()).getByText("Maximum reached")).toBeTruthy();
    expect(
      within(linkCard()).getByText(
        `The maximum of ${maximum} applications is reached. The link shows the closed page. To accept more, raise the maximum in Edit.`,
      ),
    ).toBeTruthy();
    expect(screen.getByText("On, but the role is full. Raise the maximum to accept more.")).toBeTruthy();
  });

  it("shows Paused for a role that is paused and full (S2-AC10)", async () => {
    await renderRole(
      roleDetail({ candidateCount: 50, acceptingApplications: false, status: "disabled" }),
    );

    expect(within(linkCard()).getByText("Paused")).toBeTruthy();
    expect(within(linkCard()).queryByText("Full")).toBeNull();
    expect(
      within(linkCard()).getByText(
        "Applications are turned off, and the maximum of 50 is reached. The link shows the closed page.",
      ),
    ).toBeTruthy();
  });

  it("shows the error state and loads again on Try again", async () => {
    api.getRole.mockRejectedValueOnce(new ApiError("network")).mockResolvedValueOnce(roleDetail());
    render(
      <ToastStackProvider>
        <RolePage roleId="role-1" />
      </ToastStackProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await screen.findByRole("heading", { level: 1, name: "Senior Backend Engineer" });
    expect(api.getRole).toHaveBeenCalledTimes(2);
  });

  it("shows the same Not found page for a missing role and someone else's (S2-AC19, S1-AC10)", async () => {
    api.getRole.mockRejectedValue(new ApiError("not_found"));
    render(
      <ToastStackProvider>
        <RolePage roleId="someone-elses-role" />
      </ToastStackProvider>,
    );

    expect(await screen.findByRole("heading", { level: 1, name: "Role not found" })).toBeTruthy();
    expect(screen.getByText("This role doesn’t exist, or you don’t have access to it.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to roles" }).getAttribute("href")).toBe("/roles");
  });
});

describe("Accept applications switch", () => {
  it("turns applications off once per press while the change runs (S2-B7, S2-E20)", async () => {
    const request = deferred<RoleDetail>();
    api.setAcceptingApplications.mockReturnValue(request.promise);
    await renderRole(roleDetail());
    const toggle = screen.getByRole("switch", { name: "Accept applications" });
    toggle.focus();

    fireEvent.click(toggle);
    fireEvent.click(toggle);

    expect(api.setAcceptingApplications).toHaveBeenCalledTimes(1);
    expect(api.setAcceptingApplications).toHaveBeenCalledWith("role-1", false);
    expect(toggle.getAttribute("aria-busy")).toBe("true");
    await act(async () => request.resolve(roleDetail({ acceptingApplications: false, status: "disabled" })));

    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Applications turned off")).toBeTruthy();
    // Not disabled while busy, so keyboard focus stays on the switch.
    expect(document.activeElement).toBe(toggle);
  });

  it("says a full role still shows the closed page when turned on", async () => {
    api.setAcceptingApplications.mockResolvedValue(roleDetail({ candidateCount: 50, status: "full" }));
    await renderRole(roleDetail({ candidateCount: 50, acceptingApplications: false, status: "disabled" }));

    fireEvent.click(screen.getByRole("switch"));

    await screen.findByText("The role is full, so the link still shows the closed page.");
  });

  it("keeps the switch as it was and shows a toast when the change fails", async () => {
    api.setAcceptingApplications.mockRejectedValue(new ApiError("network"));
    await renderRole(roleDetail());

    fireEvent.click(screen.getByRole("switch"));

    await screen.findByText("Applications couldn’t be updated");
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  });
});

describe("Regenerate link dialog", () => {
  it("focuses Cancel, closes on Escape, and returns focus (NFR-22)", async () => {
    await renderRole(roleDetail());
    const opener = screen.getByRole("button", { name: "Regenerate link" });
    opener.focus();

    fireEvent.click(opener);

    const dialog = screen.getByRole("dialog", { name: "Regenerate the public link?" });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(within(dialog).getByText("Applications stay turned on. Regenerating doesn’t change this setting.")).toBeTruthy();
    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("keeps Tab inside the dialog", async () => {
    await renderRole(roleDetail({ acceptingApplications: false, status: "disabled" }));
    fireEvent.click(screen.getByRole("button", { name: "Regenerate link" }));
    const dialog = screen.getByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: "Regenerate link" });
    expect(within(dialog).getByText("Applications stay turned off. Regenerating doesn’t change this setting.")).toBeTruthy();

    confirm.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });

    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close" }));
  });

  it("shows the new link after one request (S2-B8, S2-AC13 token part)", async () => {
    api.regeneratePublicToken.mockResolvedValue(roleDetail({ publicToken: "Vn3tB8wLq6" }));
    await renderRole(roleDetail());
    fireEvent.click(screen.getByRole("button", { name: "Regenerate link" }));
    const confirm = within(screen.getByRole("dialog")).getByRole("button", { name: "Regenerate link" });

    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await screen.findByText("New link created");
    expect(api.regeneratePublicToken).toHaveBeenCalledTimes(1);
    expect(within(linkCard()).getByText(/\/apply\/Vn3tB8wLq6$/)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Delete role dialog", () => {
  it.each([
    [
      38,
      2,
      "This permanently deletes the role and 38 candidates.",
      ["The role and its public link", "All 2 criteria versions", "38 candidates", "Their evaluations", "Their CV files"],
      "Delete role and 38 candidates",
    ],
    [
      1,
      1,
      "This permanently deletes the role and 1 candidate.",
      ["The role and its public link", "1 criteria version", "1 candidate", "Their evaluations", "Their CV files"],
      "Delete role and 1 candidate",
    ],
    [0, 1, "This permanently deletes the role.", ["The role and its public link", "1 criteria version"], "Delete role"],
  ])(
    "states what %i candidates and %i versions mean (S2-B10, S2-E16)",
    async (count, versions, lead, items, confirmLabel) => {
      await renderRole(roleDetail({ candidateCount: count, currentVersion: versions }));

      fireEvent.click(screen.getByRole("button", { name: "Delete role" }));

      const dialog = screen.getByRole("alertdialog", { name: "Delete “Senior Backend Engineer”?" });
      expect(within(dialog).getByText(lead)).toBeTruthy();
      expect(within(dialog).getAllByRole("listitem").map((item) => item.textContent)).toEqual(items);
      expect(within(dialog).getByRole("button", { name: confirmLabel })).toBeTruthy();
      expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" }));
      // Owner copy change (2026-10-19): only the 0-candidate variant says nobody applied.
      const noCandidatesLine = within(dialog).queryByText("No candidates have applied to this role.");
      expect(Boolean(noCandidatesLine)).toBe(count === 0);
    },
  );

  it("deletes once, goes to Roles, and toasts the deleted count from the answer", async () => {
    api.deleteRole.mockResolvedValue(38);
    await renderRole(roleDetail());
    fireEvent.click(screen.getByRole("button", { name: "Delete role" }));
    const confirm = within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Delete role and 38 candidates",
    });

    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/roles"));
    expect(api.deleteRole).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Senior Backend Engineer and 38 candidates were deleted.")).toBeTruthy();
  });

  it("toasts the 0-candidate wording", async () => {
    api.deleteRole.mockResolvedValue(0);
    await renderRole(roleDetail({ candidateCount: 0 }));
    fireEvent.click(screen.getByRole("button", { name: "Delete role" }));

    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete role" }));

    await screen.findByText("Senior Backend Engineer was deleted.");
  });

  it("keeps the dialog open with a message when deleting fails", async () => {
    api.deleteRole.mockRejectedValue(new ApiError("network"));
    await renderRole(roleDetail());
    fireEvent.click(screen.getByRole("button", { name: "Delete role" }));

    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: /^Delete role/ }));

    const dialog = screen.getByRole("alertdialog");
    await within(dialog).findByText("The role couldn’t be deleted. Check your connection and try again. Nothing was removed.");
    expect(router.push).not.toHaveBeenCalled();
  });
});

function renderWithoutWaiting(roleId = "role-1") {
  render(
    <ToastStackProvider>
      <RolePage roleId={roleId} />
    </ToastStackProvider>,
  );
}

function headingsOfLevelOne() {
  return screen.getAllByRole("heading", { level: 1 });
}

describe("One h1 in every state (UI-B10, UI-AC11)", () => {
  it("loading: only the hidden busy h1", () => {
    api.getRole.mockReturnValue(new Promise(() => {}));
    renderWithoutWaiting();

    expect(headingsOfLevelOne().map((heading) => heading.textContent)).toEqual(["Loading role"]);
    expect(headingsOfLevelOne()[0].className).toBe("visually-hidden");
  });

  it("error: the block title is the h1, announced as an alert", async () => {
    api.getRole.mockRejectedValue(new ApiError("network"));
    renderWithoutWaiting();

    const alert = await screen.findByRole("alert");
    expect(headingsOfLevelOne().map((heading) => heading.textContent)).toEqual(["This role couldn’t be loaded"]);
    expect(within(alert).getByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("not found: one h1 and the Back to roles action only", async () => {
    api.getRole.mockRejectedValue(new ApiError("not_found"));
    renderWithoutWaiting("missing");

    await screen.findByText("This role doesn’t exist, or you don’t have access to it.");
    expect(headingsOfLevelOne().map((heading) => heading.textContent)).toEqual(["Role not found"]);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Back to roles"]);
  });

  it("loaded: the role title is the only h1; cards are h2 (also with a dialog open)", async () => {
    await renderRole(roleDetail());

    expect(headingsOfLevelOne().map((heading) => heading.textContent)).toEqual(["Senior Backend Engineer"]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Public link",
      "Applications",
      "Description",
      "Criteria",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Delete role" }));
    expect(headingsOfLevelOne()).toHaveLength(1);
  });
});

describe("Role page header (UI-B6, D-73)", () => {
  it("has no back link, breadcrumb or section nav (UI-AC7)", async () => {
    await renderRole(roleDetail());

    expect(screen.queryByRole("link", { name: /^Roles$|Back to/ })).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/roles/role-1/candidates",
      "/roles/role-1/edit",
      "/roles/role-1/history",
    ]);
  });

  it("keeps a long title whole in the h1, with the actions outside it", async () => {
    const longTitle = `Principal ${"Distributed Systems ".repeat(12)}Engineer`.trim();
    await renderRole(roleDetail({ title: longTitle }));

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe(longTitle);
    for (const action of [
      screen.getByRole("link", { name: /Candidates/ }),
      screen.getByRole("link", { name: "Edit" }),
      screen.getByRole("button", { name: "Delete role" }),
    ]) {
      expect(heading.contains(action)).toBe(false);
    }
    // The Delete button shows only its icon; its name and tooltip say what it does.
    expect(screen.getByRole("button", { name: "Delete role" }).getAttribute("title")).toBe("Delete role");
  });

  it.each([
    [roleDetail(), "Accepting"],
    [roleDetail({ acceptingApplications: false, status: "disabled" }), "Paused"],
    [roleDetail({ candidateCount: 50, status: "full" }), "Full"],
  ])("shows the status word in the header and on the link card (%#)", async (role, word) => {
    await renderRole(role);

    expect(screen.getAllByText(word)).toHaveLength(2);
    expect(within(linkCard()).getByText(word)).toBeTruthy();
  });
});

describe("Description and criteria cards", () => {
  it("marks the description public and the criteria private, with the full phrases (S2-B13)", async () => {
    await renderRole(roleDetail());
    const description = screen.getByRole("region", { name: "Description" });
    const criteria = screen.getByRole("region", { name: "Criteria" });

    expect(within(description).getByTitle("Shown on the application page").textContent).toBe(
      "Public: Shown on the application page",
    );
    expect(within(criteria).getByTitle("Never shown to candidates").textContent).toBe(
      "Private: Never shown to candidates",
    );
    expect(within(criteria).getByText("Version 2")).toBeTruthy();
  });

  it("lists skills as read-only chips and numbers the custom criteria", async () => {
    await renderRole(roleDetail());
    const criteria = screen.getByRole("region", { name: "Criteria" });

    const [required, preferred] = within(criteria).getAllByRole("list");
    expect(within(required).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Go", "PostgreSQL"]);
    expect(within(preferred).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["gRPC"]);
    expect(within(criteria).queryByRole("button")).toBeNull();
    expect(within(criteria).getByText("5 years")).toBeTruthy();
    const custom = within(criteria).getAllByRole("list")[2];
    expect(custom.tagName).toBe("OL");
    expect(within(custom).getByText("Has run a service in production.")).toBeTruthy();
  });

  it("says None and No minimum for empty criteria", async () => {
    await renderRole(roleDetail({ preferredSkills: [], minimumYears: null, customCriteria: [], currentVersion: 1 }));
    const criteria = screen.getByRole("region", { name: "Criteria" });

    expect(within(criteria).getAllByText("None")).toHaveLength(2);
    expect(within(criteria).getByText("No minimum")).toBeTruthy();
    expect(within(criteria).getByRole("link", { name: /History/ }).textContent).toContain("1 version");
  });
});

describe("Applications card", () => {
  it.each([
    [roleDetail({ candidateCount: 38 }), styles.barAccent],
    [roleDetail({ candidateCount: 45 }), styles.barBrass], // ROLE_NEARLY_FULL_REMAINING left
    [roleDetail({ candidateCount: 50, status: "full" }), styles.barBrass],
    [roleDetail({ candidateCount: 45, acceptingApplications: false, status: "disabled" }), styles.barMuted],
  ])("tints the bar by the dashboard rule (%#)", async (role, tone) => {
    const { container } = await renderAndReturn(role);

    expect(container.querySelector(`.${styles.fill}`)?.classList.contains(tone)).toBe(true);
    // No "N left" text on the role page (design; S2-B1 is the dashboard only).
    expect(within(applicationsCard()).queryByText(/left/)).toBeNull();
  });

  it("toggles from the switch text too, through its label", async () => {
    api.setAcceptingApplications.mockResolvedValue(roleDetail({ acceptingApplications: false, status: "disabled" }));
    await renderRole(roleDetail());

    fireEvent.click(within(applicationsCard()).getByText("Accept applications"));

    await waitFor(() => expect(api.setAcceptingApplications).toHaveBeenCalledTimes(1));
    expect(api.setAcceptingApplications).toHaveBeenCalledWith("role-1", false);
    await screen.findByText("Turn on to accept applications with this link again.");
    const toggle = screen.getByRole("switch", { name: "Accept applications" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(toggle.getAttribute("aria-describedby")).toBe("role-switch-description");
  });
});

describe("Copy and regenerate", () => {
  it("shows Copy link again for a regenerated link, and copies the new one", async () => {
    clipboard.writeText.mockResolvedValue(undefined);
    api.regeneratePublicToken.mockResolvedValue(roleDetail({ publicToken: "Vn3tB8wLq6" }));
    await renderRole(roleDetail());
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByRole("button", { name: "Link copied" });

    fireEvent.click(screen.getByRole("button", { name: "Regenerate link" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Regenerate link" }));
    await screen.findByText("New link created");
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    await waitFor(() =>
      expect(clipboard.writeText).toHaveBeenLastCalledWith(`${window.location.origin}/apply/Vn3tB8wLq6`),
    );
  });

  it("keeps the dialog and the current link when regenerating fails", async () => {
    api.regeneratePublicToken.mockRejectedValue(new ApiError("network"));
    await renderRole(roleDetail());
    fireEvent.click(screen.getByRole("button", { name: "Regenerate link" }));

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Regenerate link" }));

    const failure = await within(screen.getByRole("dialog")).findByRole("alert");
    expect(failure.textContent).toBe(
      "The link couldn’t be regenerated. Check your connection and try again. The current link still works.",
    );
    expect(within(linkCard()).getByText(/\/apply\/k7Q2mX9pR4$/)).toBeTruthy();
  });

  it("sends a missing role to Not found when regenerating (S2-B11)", async () => {
    api.regeneratePublicToken.mockRejectedValue(new ApiError("not_found"));
    await renderRole(roleDetail());
    fireEvent.click(screen.getByRole("button", { name: "Regenerate link" }));

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Regenerate link" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Role not found" })).toBeTruthy();
    expect(headingsOfLevelOne()).toHaveLength(1);
  });
});

async function renderAndReturn(role: RoleDetail) {
  api.getRole.mockResolvedValue(role);
  const result = render(
    <ToastStackProvider>
      <RolePage roleId={role.id} />
    </ToastStackProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: role.title });
  return result;
}
