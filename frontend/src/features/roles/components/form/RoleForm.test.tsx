import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Link from "next/link";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/Toast";
import { ApiError } from "@/lib/api/errors";
import { MAX_CUSTOM_CRITERIA, ROLE_DESCRIPTION_MAX_LENGTH } from "@/lib/constants";
import { formatNumber } from "@/lib/numbers";
import { roleDetail } from "@/test/roleDetail";
import type { RoleDetail } from "../../types";
import { RoleForm } from "./RoleForm";
import { LENGTH_COUNTER_FROM_SHARE } from "./roleFormIds";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const api = vi.hoisted(() => ({ createRole: vi.fn(), updateRole: vi.fn(), getRole: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../../api", () => api);

const ENGLISH_ONLY = "Only English is supported. Please write this field in English.";

function renderCreate() {
  return render(
    <ToastProvider>
      <RoleForm mode="create" />
    </ToastProvider>,
  );
}

function renderEdit(role: RoleDetail = roleDetail(), onRoleMissing = vi.fn()) {
  render(
    <ToastProvider>
      <RoleForm mode="edit" role={role} onRoleMissing={onRoleMissing} />
    </ToastProvider>,
  );
  return { onRoleMissing };
}

// The first field with this label: the role's own fields come before the criteria rows.
function field(label: string | RegExp) {
  return screen.getAllByLabelText(label)[0] as HTMLInputElement;
}

// The error summary, not the live region that announces the same text.
function summary(text: string) {
  return screen.getAllByText(text).filter((element) => !element.closest("[aria-live]"));
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(field(label), { target: { value } });
}

function addSkill(label: RegExp, skill: string) {
  type(label, skill);
  fireEvent.keyDown(field(label), { key: "Enter" });
}

function fillValidRole() {
  type("Title", "Data Engineer");
  type("Description", "Build the pipelines that feed our analytics.");
  addSkill(/^Required skills/, "SQL");
}

function liveRegionText(): string {
  return document.querySelector("form > [aria-live='polite']")?.textContent ?? "";
}

// The text under a field, through its aria-describedby link.
function messageOf(element: HTMLElement): string {
  const ids = (element.getAttribute("aria-describedby") ?? "").split(" ");
  return ids.map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
}

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Value>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});

describe("Create role", () => {
  it("states that the description is public and criteria are not (S2-AC24, S2-B13)", () => {
    renderCreate();

    expect(messageOf(field("Description"))).toContain("Shown publicly on the application page.");
    expect(screen.getByText(/Criteria are never shown to candidates/)).toBeTruthy();
    expect(screen.getByText(/New roles start with applications turned off/)).toBeTruthy();
    expect(field("Maximum applications").value).toBe("50");
  });

  it("sends the trimmed role and lands on the role page with a toast", async () => {
    api.createRole.mockResolvedValue(roleDetail({ id: "new-role" }));
    renderCreate();
    fillValidRole();
    type("Title", "  Data Engineer  ");

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/roles/new-role"));
    expect(api.createRole).toHaveBeenCalledWith({
      title: "Data Engineer",
      description: "Build the pipelines that feed our analytics.",
      requiredSkills: ["SQL"],
      preferredSkills: [],
      minimumYears: null,
      customCriteria: [],
      maxApplications: 50,
    });
    expect(screen.getByText("Role created")).toBeTruthy();
  });

  it("sends one request on a double click and shows Creating… until it ends (S2-E20)", async () => {
    const request = deferred<RoleDetail>();
    api.createRole.mockReturnValue(request.promise);
    renderCreate();
    fillValidRole();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));
    const busyButton = screen.getByRole("button", { name: "Creating…" }) as HTMLButtonElement;
    fireEvent.click(busyButton);
    fireEvent.submit(busyButton.closest("form") as HTMLFormElement);

    expect(api.createRole).toHaveBeenCalledTimes(1);
    expect(busyButton.disabled).toBe(true);
    expect(field("Title").readOnly).toBe(true);
    await act(async () => request.resolve(roleDetail()));
  });

  it("shows field errors and the summary after a failed submit, focuses the first field, and updates live", () => {
    renderCreate();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    expect(api.createRole).not.toHaveBeenCalled();
    expect(summary("3 fields need changes before this role can be saved.")).toHaveLength(1);
    expect(liveRegionText()).toBe("3 fields need changes before this role can be saved.");
    expect(document.activeElement).toBe(field("Title"));
    expect(messageOf(field("Title"))).toBe("Title must be at least 2 characters.");
    expect(messageOf(field("Description"))).toContain("Description must be at least 20 characters. It’s now 0.");
    expect(messageOf(field(/^Required skills/))).toBe("Add at least 1 required skill.");

    type("Title", "Data Engineer");

    expect(messageOf(field("Title"))).toBe("2 to 250 characters.");
    expect(summary("2 fields need changes before this role can be saved.")).toHaveLength(1);
  });

  it("rejects non-Latin letters with the English-only message and sends nothing (S2-AC25)", () => {
    renderCreate();
    fillValidRole();
    type("Title", "مهندس برمجيات");

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    expect(messageOf(field("Title"))).toBe(ENGLISH_ONLY);
    expect(api.createRole).not.toHaveBeenCalled();
  });

  it("refuses a duplicate, a skill already in the other list, and non-English skills at entry (S2-AC20)", () => {
    renderCreate();
    addSkill(/^Required skills/, "Python");

    expect(liveRegionText()).toBe("Python added to Required skills.");
    addSkill(/^Required skills/, "python");
    expect(screen.getByRole("alert").textContent).toBe("“python” is already in this list.");
    expect(field(/^Required skills/).value).toBe("python");

    addSkill(/^Preferred skills/, "PYTHON");
    expect(messageOf(field(/^Preferred skills/))).toBe(
      "“PYTHON” is already in Required skills. A skill can be in only one list.",
    );

    addSkill(/^Preferred skills/, "Инженер");
    expect(messageOf(field(/^Preferred skills/))).toBe(ENGLISH_ONLY);
  });

  it("adds a skill with a comma and removes chips by button and Backspace", () => {
    renderCreate();
    type(/^Required skills/, "Go,");
    addSkill(/^Required skills/, "C# / .NET (5+ years)");

    fireEvent.click(screen.getByRole("button", { name: "Remove Go" }));
    expect(liveRegionText()).toBe("Go removed.");
    fireEvent.keyDown(field(/^Required skills/), { key: "Backspace" });

    expect(screen.queryByRole("button", { name: /^Remove C#/ })).toBeNull();
  });

  it("limits custom criteria and focuses a new criterion's name", () => {
    renderCreate();
    const addButton = () => screen.getByRole("button", { name: "Add criterion" });

    fireEvent.click(addButton());
    expect(document.activeElement).toBe(screen.getAllByLabelText("Name")[0]);
    for (let index = 1; index < MAX_CUSTOM_CRITERIA; index += 1) fireEvent.click(addButton());

    expect(addButton().getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText("You’ve added the maximum of 10 criteria.")).toBeTruthy();
  });

  it("shows the backend's field rules with the form's own messages (Stage B note 5)", async () => {
    api.createRole.mockRejectedValue(
      new ApiError("validation_failed", [
        { field: "title", rule: "english_only" },
        { field: "required_skills.0", rule: "duplicate" },
      ]),
    );
    renderCreate();
    fillValidRole();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    await waitFor(() => expect(summary("2 fields need changes before this role can be saved.")).toHaveLength(1));
    expect(messageOf(field("Title"))).toBe(ENGLISH_ONLY);
    expect(messageOf(field(/^Required skills/))).toBe("“SQL” is already in this list.");

    type("Title", "Another title");
    expect(messageOf(field("Title"))).toBe("2 to 250 characters.");
  });

  it("keeps every input after a network failure (S2-E19)", async () => {
    api.createRole.mockRejectedValue(new ApiError("network"));
    renderCreate();
    fillValidRole();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The role couldn’t be created.");
    expect(alert.textContent).toContain("Everything you entered is still here.");
    expect(field("Title").value).toBe("Data Engineer");
    expect(screen.getByRole("button", { name: "Create role" })).toBeTruthy();
  });
});

describe("Edit role", () => {
  function saveButton() {
    return screen.getByRole("button", { name: "Save changes" });
  }

  function versionNote(): string {
    return document.getElementById("role-version-note")?.textContent ?? "";
  }

  it("keeps Save unavailable until something changes, and again when the change is undone", () => {
    renderEdit();

    expect(saveButton().getAttribute("aria-disabled")).toBe("true");
    expect(versionNote()).toContain("Version 2.");

    type("Title", "Staff Engineer");
    expect(saveButton().getAttribute("aria-disabled")).toBeNull();
    expect(versionNote()).toContain("Saving keeps version 2.");

    type("Title", " Senior Backend Engineer ");
    expect(saveButton().getAttribute("aria-disabled")).toBe("true");
  });

  it("says when saving creates a version, and not for a re-added skill in another order (S2-AC4, S2-AC7)", () => {
    renderEdit();

    fireEvent.click(screen.getByRole("button", { name: "Remove Go" }));
    expect(versionNote()).toContain("Saving will create version 3.");

    addSkill(/^Required skills/, "Go");
    expect(versionNote()).toContain("Version 2.");
    expect(saveButton().getAttribute("aria-disabled")).toBe("true");
  });

  it("sends the loaded edit revision and toasts the version (S2-B12)", async () => {
    api.updateRole.mockResolvedValue(roleDetail({ currentVersion: 3 }));
    renderEdit();
    type("Description", "A new description that is long enough.");

    fireEvent.click(saveButton());

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/roles/role-1"));
    expect(api.updateRole).toHaveBeenCalledWith("role-1", expect.objectContaining({ title: "Senior Backend Engineer" }), 4);
    expect(screen.getByText("Version 3 is now the current version.")).toBeTruthy();
  });

  it("shows the conflict notice, blocks Save, and reloads the latest role (S2-AC22, S2-E7)", async () => {
    api.updateRole.mockRejectedValue(new ApiError("edit_conflict"));
    api.getRole.mockResolvedValue(roleDetail({ title: "Saved in another tab", editRevision: 5 }));
    renderEdit();
    type("Title", "My edit");

    fireEvent.click(saveButton());

    const notice = await screen.findByText("This role changed since you opened it. Reload to continue.");
    expect(saveButton().getAttribute("aria-disabled")).toBe("true");
    fireEvent.submit(saveButton().closest("form") as HTMLFormElement);
    expect(api.updateRole).toHaveBeenCalledTimes(1);

    fireEvent.click(within(notice.closest("[role='alert']") as HTMLElement).getByRole("button", { name: "Reload" }));

    await screen.findByText("Role reloaded");
    expect(field("Title").value).toBe("Saved in another tab");
    expect(screen.queryByText("This role changed since you opened it. Reload to continue.")).toBeNull();
  });

  it("shows Not found when the role was deleted while editing", async () => {
    api.updateRole.mockRejectedValue(new ApiError("not_found"));
    const { onRoleMissing } = renderEdit();
    type("Title", "My edit");

    fireEvent.click(saveButton());

    await waitFor(() => expect(onRoleMissing).toHaveBeenCalled());
  });

  it("asks before leaving with unsaved changes, with Stay focused first (S2-E21)", () => {
    renderEdit();
    type("Title", "Unsaved title");
    const cancel = screen.getByRole("button", { name: "Cancel" });
    cancel.focus();

    fireEvent.click(cancel);

    const dialog = screen.getByRole("dialog", { name: "Leave without saving?" });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Stay" }));
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(cancel);

    // A link of the app shell (the breadcrumb is gone, UI-B6).
    render(<Link href="/roles">Roles</Link>);
    fireEvent.click(screen.getByRole("link", { name: "Roles" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Leave" }));
    expect(router.push).toHaveBeenCalledWith("/roles");
  });

  it("leaves without asking when nothing changed", () => {
    renderEdit();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(router.push).toHaveBeenCalledWith("/roles/role-1");
  });
});

describe("Description formatting hint (S2-B17, S2-AC30)", () => {
  const HINT = "A blank line starts a new paragraph. Start a line with “- ” for a bullet.";

  // The hint is its own element, linked to the Description field.
  function expectHintShown() {
    const hint = screen.getByText(HINT);
    const describedBy = (field("Description").getAttribute("aria-describedby") ?? "").split(" ");
    expect(describedBy).toContain(hint.id);
    expect(describedBy.indexOf(hint.id)).toBe(describedBy.length - 1);
  }

  it("is shown in the create form", () => {
    renderCreate();

    expectHintShown();
  });

  it("is shown in the edit form", () => {
    renderEdit();

    expectHintShown();
  });

  it("stays shown when the field has an error", () => {
    renderCreate();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    expect(messageOf(field("Description"))).toContain("Description must be at least 20 characters.");
    expectHintShown();
  });

  it("stays shown with the character counter", () => {
    renderCreate();

    const counterFrom = Math.floor(ROLE_DESCRIPTION_MAX_LENGTH * LENGTH_COUNTER_FROM_SHARE);
    type("Description", "a".repeat(counterFrom));

    expect(messageOf(field("Description"))).toContain(
      `${formatNumber(counterFrom)} / ${formatNumber(ROLE_DESCRIPTION_MAX_LENGTH)}`,
    );
    expectHintShown();
  });
});
