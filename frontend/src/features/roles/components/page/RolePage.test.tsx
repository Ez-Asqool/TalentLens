import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import { roleDetail } from "@/test/roleDetail";
import type { RoleDetail } from "../../types";
import { RolePage } from "./RolePage";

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
  return screen.getByRole("complementary", { name: "Public link" });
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

    expect(screen.getByRole("status").textContent).toBe("Loading role");
  });

  it("shows details, criteria, version, counter and the section links (S2 Output)", async () => {
    await renderRole(roleDetail());

    expect(screen.getByText("Created 2 Oct 2026")).toBeTruthy();
    expect(screen.getByText("Version 2")).toBeTruthy();
    expect(screen.getByText("5 years")).toBeTruthy();
    expect(screen.getByText("Production ownership")).toBeTruthy();
    expect(within(linkCard()).getByLabelText("38 of 50 applications")).toBeTruthy();
    const candidatesLink = screen.getByRole("link", { name: /Candidates/ });
    expect(candidatesLink.getAttribute("href")).toBe("/roles/role-1/candidates");
    expect(candidatesLink.textContent).toBe("Candidates(38)");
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

    await screen.findByRole("button", { name: "Copied" });
    expect(clipboard.writeText).toHaveBeenCalledWith(link);
    expect(screen.getByText("Link copied")).toBeTruthy();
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
    expect(within(linkCard()).getByText("Maximum reached")).toBeTruthy();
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

      fireEvent.click(screen.getByRole("button", { name: "Delete" }));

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
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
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
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete role" }));

    await screen.findByText("Senior Backend Engineer was deleted.");
  });

  it("keeps the dialog open with a message when deleting fails", async () => {
    api.deleteRole.mockRejectedValue(new ApiError("network"));
    await renderRole(roleDetail());
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: /^Delete role/ }));

    const dialog = screen.getByRole("alertdialog");
    await within(dialog).findByText("Something went wrong. Please try again.");
    expect(router.push).not.toHaveBeenCalled();
  });
});
