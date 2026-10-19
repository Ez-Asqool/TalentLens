import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { RoleSummary } from "../types";
import { RolesDashboard } from "./RolesDashboard";

const api = vi.hoisted(() => ({ listRoles: vi.fn() }));
vi.mock("../api", () => api);

function summary(overrides: Partial<RoleSummary>): RoleSummary {
  return {
    id: "role",
    title: "Role",
    createdAt: "2026-10-02T09:30:00Z",
    status: "accepting",
    candidateCount: 0,
    maxApplications: 50,
    applicationsLeft: null,
    ...overrides,
  };
}

describe("RolesDashboard (S2-B1)", () => {
  it("lists the roles in the order received, newest first, with status, counter and N left (S2-AC9, S2-AC27)", async () => {
    api.listRoles.mockResolvedValue([
      summary({ id: "a", title: "Product Designer", candidateCount: 47, applicationsLeft: 3 }),
      summary({ id: "b", title: "Data Analyst", candidateCount: 50, status: "full" }),
      summary({ id: "c", title: "Support Lead", status: "disabled", candidateCount: 12, maxApplications: 40 }),
    ]);

    render(<RolesDashboard />);

    const rows = await screen.findAllByRole("link", { name: /applications/ });
    expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual([
      "Product Designer. Accepting. 47 of 50 applications, 3 left. Created 2 Oct 2026.",
      "Data Analyst. Full. 50 of 50 applications. Created 2 Oct 2026.",
      "Support Lead. Disabled. 12 of 40 applications. Created 2 Oct 2026.",
    ]);
    expect(rows[0].getAttribute("href")).toBe("/roles/a");
    expect(screen.getByText("3 of 5 roles")).toBeTruthy();
  });

  it("shows the empty state with Create role", async () => {
    api.listRoles.mockResolvedValue([]);

    render(<RolesDashboard />);

    expect(await screen.findByText("Create your first role")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Create role" }).getAttribute("href")).toBe("/roles/new");
  });

  it("shows the error state and loads again on Try again", async () => {
    api.listRoles.mockRejectedValueOnce(new ApiError("network")).mockResolvedValueOnce([]);

    render(<RolesDashboard />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Create your first role")).toBeTruthy();
  });

  it("disables Create role with an explanation at the maximum (S2-B3)", async () => {
    api.listRoles.mockResolvedValue(
      ["a", "b", "c", "d", "e"].map((id) => summary({ id, title: `Role ${id}` })),
    );

    render(<RolesDashboard />);

    const create = await screen.findByRole("button", { name: "Create role" });
    expect(create.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText("You’re using all 5 roles. Delete a role to make room for a new one.")).toBeTruthy();
  });
});
