import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import { EditRoleScreen } from "./EditRoleScreen";

const api = vi.hoisted(() => ({ getRole: vi.fn(), createRole: vi.fn(), updateRole: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../../api", () => api);

function renderScreen() {
  render(
    <ToastStackProvider>
      <EditRoleScreen roleId="role-1" />
    </ToastStackProvider>,
  );
}

function h1Texts(): string[] {
  return screen.getAllByRole("heading", { level: 1, hidden: true }).map((heading) => heading.textContent ?? "");
}

// Every state of Edit role has exactly one h1 (UI-B10, UI-AC11).
describe("Edit role states", () => {
  it("has a hidden busy h1 while the role loads", () => {
    api.getRole.mockReturnValue(new Promise(() => {}));
    renderScreen();

    expect(h1Texts()).toEqual(["Loading role"]);
  });

  it("has one h1 when the role could not be loaded", async () => {
    api.getRole.mockRejectedValue(new ApiError("network"));
    renderScreen();

    await screen.findByText("This role couldn’t be loaded");
    expect(h1Texts()).toEqual(["Edit role"]);
  });

  it("has one h1 on Not found", async () => {
    api.getRole.mockRejectedValue(new ApiError("not_found"));
    renderScreen();

    await screen.findByText("Role not found");
    expect(h1Texts()).toEqual(["Role not found"]);
  });
});
