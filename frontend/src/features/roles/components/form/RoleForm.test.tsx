import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Link from "next/link";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import {
  DEFAULT_MAX_APPLICATIONS,
  MAX_APPLICATIONS_LIMIT,
  MAX_APPLICATIONS_QUICK_LOW,
  MAX_CUSTOM_CRITERIA,
  MAX_EXPERIENCE_YEARS,
  MAX_ROLES_PER_USER,
  ROLE_DESCRIPTION_MAX_LENGTH,
} from "@/lib/constants";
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
    <ToastStackProvider>
      <RoleForm mode="create" />
    </ToastStackProvider>,
  );
}

function renderEdit(role: RoleDetail = roleDetail(), onRoleMissing = vi.fn()) {
  render(
    <ToastStackProvider>
      <RoleForm mode="edit" role={role} onRoleMissing={onRoleMissing} />
    </ToastStackProvider>,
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

    expect(screen.getByText("Public").textContent).toBe("Public: shown on the application page");
    expect(screen.getByText("Private").textContent).toBe(
      "Private: never shown to candidates. Every application is evaluated against them.",
    );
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
    expect(document.activeElement).toBe(summary("3 fields need changes before this role can be saved.")[0].closest("[tabindex='-1']"));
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
    const { unmount } = renderCreate();
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));
    expect(document.activeElement).toBe(screen.getAllByLabelText("Name")[0]);
    unmount();

    // Start one below the limit instead of clicking Add criterion nine times: each
    // role query walks the whole form, which made this test slow.
    const criteria = Array.from({ length: MAX_CUSTOM_CRITERIA - 1 }, (_, index) => ({
      name: `Criterion ${index + 1}`,
      description: "A description for this criterion.",
    }));
    renderEdit(roleDetail({ customCriteria: criteria }));
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));

    const names = screen.getAllByLabelText("Name");
    expect(names).toHaveLength(MAX_CUSTOM_CRITERIA);
    expect(document.activeElement).toBe(names[MAX_CUSTOM_CRITERIA - 1]);
    const fullButton = screen.getByRole("button", { name: "You’ve added the maximum of 10 criteria." });
    expect(fullButton.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(fullButton);
    expect(screen.getAllByLabelText("Name")).toHaveLength(MAX_CUSTOM_CRITERIA);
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

  it("asks before leaving with unsaved changes, with Keep editing focused first (S2-E21)", () => {
    renderEdit();
    type("Title", "Unsaved title");
    const cancel = screen.getByRole("button", { name: "Cancel" });
    cancel.focus();

    fireEvent.click(cancel);

    const dialog = screen.getByRole("dialog", { name: "Discard your changes?" });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Keep editing" }));
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(cancel);

    // A link of the app shell (the breadcrumb is gone, UI-B6).
    render(<Link href="/roles">Roles</Link>);
    fireEvent.click(screen.getByRole("link", { name: "Roles" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard" }));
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

// ── One page with three sections (S2-B22 to S2-B24, D-69, Day 18 step 6) ──

function overview() {
  return within(screen.getByRole("complementary", { name: "Form overview" }));
}

function step(name: RegExp) {
  return overview().getByRole("link", { name });
}

function readinessText(): string {
  return document.getElementById("role-readiness")?.textContent ?? "";
}

function summaryValue(label: string): string {
  return overview().getByText(label).closest("div")?.querySelector("dd")?.textContent ?? "";
}

describe("Length counter (owner decision, Day 18)", () => {
  it("is always visible but hidden from screen readers, and linked from 90% of the limit", () => {
    renderCreate();
    type("Description", "Short text");

    const visible = screen.getByText(`10 / ${formatNumber(ROLE_DESCRIPTION_MAX_LENGTH)}`);
    expect(visible.getAttribute("aria-hidden")).toBe("true");
    expect(messageOf(field("Description"))).not.toContain(`/ ${formatNumber(ROLE_DESCRIPTION_MAX_LENGTH)}`);
  });
});

describe("Step indicator and readiness (S2-B22, S2-AC35)", () => {
  it("starts at 0 of 3 with three things left, and counts done sections as the form fills", () => {
    renderCreate();

    expect(screen.getByText("0 of 3 sections done")).toBeTruthy();
    expect(readinessText()).toBe("3 things left: Title, Description, Required skills");

    type("Title", "Data Engineer");
    type("Description", "Build the pipelines that feed our analytics.");
    expect(readinessText()).toBe("1 thing left: Required skills");
    expect(step(/^1\. Basics/).getAttribute("aria-label")).toBe("1. Basics, complete");

    addSkill(/^Required skills/, "SQL");
    expect(readinessText()).toBe("Ready to create");
    expect(screen.getByText("3 of 3 sections done")).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Sections done" }).getAttribute("aria-valuenow")).toBe("3");
  });

  it("shows the error count of each section after a failed submit", () => {
    renderCreate();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    expect(step(/^1\. Basics/).getAttribute("aria-label")).toBe("1. Basics, 2 errors");
    expect(step(/^2\. Criteria/).getAttribute("aria-label")).toBe("2. Criteria, 1 error");
    expect(step(/^3\. Applications/).getAttribute("aria-label")).toBe("3. Applications");
  });

  it("marks the first section current, and a chosen step moves focus to its heading", () => {
    renderCreate();
    type("Title", "Unsaved");

    expect(step(/^1\. Basics/).getAttribute("aria-current")).toBe("step");
    fireEvent.click(step(/^3\. Applications/));

    expect(step(/^3\. Applications/).getAttribute("aria-current")).toBe("step");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Applications" }));
    // A link to a place on this page is not a way out of the form.
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Field errors and the error summary (S2-B23, S2-AC36)", () => {
  it("shows no error while typing, and the field's error once it loses focus", () => {
    renderCreate();
    type("Title", "B");

    expect(messageOf(field("Title"))).toBe("2 to 250 characters.");
    fireEvent.blur(field("Title"));

    expect(messageOf(field("Title"))).toBe("Title must be at least 2 characters.");
    expect(screen.queryByText(/changes before this role can be saved/)).toBeNull();
  });

  it("links each field in error, focuses the summary, sends nothing, and is not an alert", () => {
    renderCreate();
    type("Title", "Data Engineer");
    addSkill(/^Required skills/, "SQL");
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    const box = summary("3 fields need changes before this role can be saved.")[0].closest(
      "[tabindex='-1']",
    ) as HTMLElement;
    expect(document.activeElement).toBe(box);
    expect(box.getAttribute("role")).toBeNull();
    const links = within(box).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Description must be at least 20 characters. It’s now 0.",
      "Criterion 1: Enter a name for this criterion.",
      "Criterion 1: Add a description for this criterion.",
    ]);
    fireEvent.click(links[1]);
    expect(document.activeElement).toBe(screen.getAllByLabelText("Name")[0]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.createRole).not.toHaveBeenCalled();
  });
});

describe("Number steppers", () => {
  it("steps minimum years from None to 0 and back, and stops at the maximum", () => {
    renderCreate();
    const decrease = screen.getByRole("button", { name: "Decrease minimum years" });
    const increase = screen.getByRole("button", { name: "Increase minimum years" });

    expect(field(/^Minimum years/).placeholder).toBe("None");
    expect(decrease.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(increase);
    expect(field(/^Minimum years/).value).toBe("0");
    fireEvent.click(decrease);
    expect(field(/^Minimum years/).value).toBe("");

    type(/^Minimum years/, String(MAX_EXPERIENCE_YEARS));
    expect(increase.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(increase);
    expect(field(/^Minimum years/).value).toBe(String(MAX_EXPERIENCE_YEARS));
  });

  it("steps with ArrowUp and ArrowDown in the field and stops at the limits", () => {
    renderCreate();
    const maximum = field("Maximum applications");

    fireEvent.keyDown(maximum, { key: "ArrowUp" });
    expect(maximum.value).toBe(String(DEFAULT_MAX_APPLICATIONS + 1));
    type("Maximum applications", "1");
    fireEvent.keyDown(maximum, { key: "ArrowDown" });
    expect(maximum.value).toBe("1");
    expect(
      screen.getByRole("button", { name: "Decrease maximum applications" }).getAttribute("aria-disabled"),
    ).toBe("true");
    type("Maximum applications", String(MAX_APPLICATIONS_LIMIT));
    fireEvent.keyDown(maximum, { key: "ArrowUp" });
    expect(maximum.value).toBe(String(MAX_APPLICATIONS_LIMIT));
  });

  it("sets the maximum from a quick value, which shows as pressed", () => {
    renderCreate();
    const quick = within(screen.getByRole("group", { name: "Quick values" }));
    const quickButton = (value: number) => quick.getByRole("button", { name: `${value} applications` });

    expect(quickButton(DEFAULT_MAX_APPLICATIONS).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(quickButton(MAX_APPLICATIONS_QUICK_LOW));

    expect(field("Maximum applications").value).toBe(String(MAX_APPLICATIONS_QUICK_LOW));
    expect(quickButton(MAX_APPLICATIONS_QUICK_LOW).getAttribute("aria-pressed")).toBe("true");
    expect(quickButton(DEFAULT_MAX_APPLICATIONS).getAttribute("aria-pressed")).toBe("false");
  });
});

describe("Live summary, How applications will be evaluated", () => {
  it("follows the criteria as they are entered", () => {
    renderCreate();
    expect(summaryValue("Required skills")).toBe("Not set yet");
    expect(summaryValue("Minimum experience")).toBe("No minimum");

    ["Go", "SQL", "Kafka", "Docker"].forEach((skill) => addSkill(/^Required skills/, skill));
    type(/^Minimum years/, "5");
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));
    fireEvent.change(screen.getAllByLabelText("Name")[0], { target: { value: "Mentoring" } });

    expect(summaryValue("Required skills")).toBe("4");
    expect(overview().getByText("+1 more")).toBeTruthy();
    expect(summaryValue("Minimum experience")).toBe("5+ years");
    expect(overview().getByText("Mentoring")).toBeTruthy();
    expect(summaryValue("Maximum applications")).toBe(String(DEFAULT_MAX_APPLICATIONS));
  });
});

describe("10 of 10 criteria", () => {
  it("keeps the full button focusable, says why, and adds nothing more", () => {
    // Start one below the limit instead of clicking Add criterion nine times (see above).
    const criteria = Array.from({ length: MAX_CUSTOM_CRITERIA - 1 }, (_, index) => ({
      name: `Criterion ${index + 1}`,
      description: "A description for this criterion.",
    }));
    renderEdit(roleDetail({ customCriteria: criteria }));
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));
    const full = screen.getByRole("button", { name: "You’ve added the maximum of 10 criteria." });

    fireEvent.click(full);

    expect(screen.getAllByLabelText("Name")).toHaveLength(MAX_CUSTOM_CRITERIA);
    expect(screen.getByText(`${MAX_CUSTOM_CRITERIA} / ${MAX_CUSTOM_CRITERIA}`)).toBeTruthy();
  });
});

describe("Create sends what it sent before", () => {
  it("sends every field, from the steppers and a quick value too, in one request", async () => {
    api.createRole.mockResolvedValue(roleDetail({ id: "new-role" }));
    renderCreate();
    fillValidRole();
    addSkill(/^Preferred skills/, "dbt");
    fireEvent.click(screen.getByRole("button", { name: "Increase minimum years" }));
    fireEvent.click(screen.getByRole("button", { name: "Increase minimum years" }));
    fireEvent.click(screen.getByRole("button", { name: "Add criterion" }));
    fireEvent.change(screen.getAllByLabelText("Name")[0], { target: { value: " Mentoring " } });
    fireEvent.change(screen.getAllByLabelText("Description")[1], { target: { value: "Has helped others grow." } });
    fireEvent.click(screen.getByRole("button", { name: `${MAX_APPLICATIONS_LIMIT} applications` }));

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/roles/new-role"));
    expect(api.createRole).toHaveBeenCalledTimes(1);
    expect(api.createRole).toHaveBeenCalledWith({
      title: "Data Engineer",
      description: "Build the pipelines that feed our analytics.",
      requiredSkills: ["SQL"],
      preferredSkills: ["dbt"],
      minimumYears: 1,
      customCriteria: [{ name: "Mentoring", description: "Has helped others grow." }],
      maxApplications: MAX_APPLICATIONS_LIMIT,
    });
  });

  it("locks the chips, steppers, and Cancel while saving", async () => {
    const request = deferred<RoleDetail>();
    api.createRole.mockReturnValue(request.promise);
    renderCreate();
    fillValidRole();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    expect((screen.getByRole("button", { name: "Remove SQL" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Increase minimum years" }).getAttribute("aria-disabled")).toBe("true");
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => request.resolve(roleDetail()));
  });
});

describe("Toasts (UI-B9)", () => {
  it("shows Role created as a status, not an alert", async () => {
    api.createRole.mockResolvedValue(roleDetail({ id: "new-role" }));
    renderCreate();
    fillValidRole();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    const toast = (await screen.findByText("Role created")).closest("[role]") as HTMLElement;
    expect(toast.getAttribute("role")).toBe("status");
    expect(toast.textContent).toContain("Its public link is ready on the role page.");
  });

  it("shows the role limit as an error toast and keeps the form", async () => {
    api.createRole.mockRejectedValue(new ApiError("role_limit_reached"));
    renderCreate();
    fillValidRole();

    fireEvent.click(screen.getByRole("button", { name: "Create role" }));

    const toast = await screen.findByRole("alert");
    expect(toast.textContent).toContain("The role couldn’t be created.");
    expect(toast.textContent).toContain(
      `You’re using all ${MAX_ROLES_PER_USER} roles. Delete a role to make room for a new one.`,
    );
    expect(field("Title").value).toBe("Data Engineer");
  });

  it("says Your changes couldn’t be saved in Edit after a network failure", async () => {
    api.updateRole.mockRejectedValue(new ApiError("network"));
    renderEdit();
    type("Title", "Staff Engineer");

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Your changes couldn’t be saved.");
    expect(field("Title").value).toBe("Staff Engineer");
  });
});

describe("Edit role page (S2-B24, S2-AC37, UI-B10)", () => {
  it("has one h1 with the role as its context line, and no back link", () => {
    renderEdit();

    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual([
      "Edit role",
    ]);
    expect(screen.getByText("Senior Backend Engineer", { selector: "span" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^Back to/ })).toBeNull();
  });

  it("opens with No changes yet as Save's reason, and says Ready to save after a change", () => {
    renderEdit();

    expect(readinessText()).toBe("No changes yet");
    expect(screen.getByRole("button", { name: "Save changes" }).getAttribute("aria-describedby")).toBe(
      "role-readiness",
    );
    type("Title", "Staff Engineer");
    expect(readinessText()).toBe("Ready to save");
    type("Title", "Senior Backend Engineer");
    expect(readinessText()).toBe("No changes yet");
  });

  it("shows the conflict in the readiness line too", async () => {
    api.updateRole.mockRejectedValue(new ApiError("edit_conflict"));
    renderEdit();
    type("Title", "My edit");

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(readinessText()).toBe("This role changed since you opened it. Reload to continue."));
  });
});

describe("Create role page (UI-B10)", () => {
  it("has one h1, Create role, with no context line and no role counter", () => {
    renderCreate();

    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual([
      "Create role",
    ]);
    expect(screen.queryByText(/This will be role/)).toBeNull();
  });
});

describe("Discard flow (S2-E21)", () => {
  it("asks Discard this role? in Create, keeps editing, then discards to the roles list", () => {
    renderCreate();
    type("Title", "Data Engineer");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    const dialog = screen.getByRole("dialog", { name: "Discard this role?" });
    expect(dialog.textContent).toContain("Your changes will be lost.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(field("Title").value).toBe("Data Engineer");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard" }));
    expect(router.push).toHaveBeenCalledWith("/roles");
  });
});

describe("Tablet and phone layout (D-69)", () => {
  it("shows the section strip and the floating action bar instead of the panel", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 959px)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    renderEdit();

    expect(screen.queryByRole("complementary", { name: "Form overview" })).toBeNull();
    expect(screen.getByRole("navigation", { name: "Form sections" })).toBeTruthy();
    const bar = document.querySelector("[data-float-bar]") as HTMLElement;
    expect(within(bar).getByRole("button", { name: "Save changes" })).toBeTruthy();
    expect(within(bar).getByText("No changes yet")).toBeTruthy();
    expect(document.getElementById("role-version-note")?.textContent).toContain("Version 2.");
    vi.unstubAllGlobals();
  });
});
