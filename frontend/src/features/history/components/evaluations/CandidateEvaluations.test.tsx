import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/dates";
import { resetScreenWidth, setScreenWidth } from "@/test/candidates";
import { candidateEvaluation } from "@/test/history";
import { CandidateEvaluations } from "./CandidateEvaluations";

const api = vi.hoisted(() => ({ listCandidateEvaluations: vi.fn() }));
vi.mock("../../api", () => api);

afterEach(() => {
  resetScreenWidth();
});

const five = [
  candidateEvaluation({ id: "e-5", evaluatedAt: "2026-10-24T09:41:00Z", score: 86, criteriaVersion: 4, isLatest: true }),
  candidateEvaluation({ id: "e-4", evaluatedAt: "2026-10-23T16:12:00Z", score: 84, criteriaVersion: 4, isLatest: false }),
  candidateEvaluation({ id: "e-3", evaluatedAt: "2026-10-21T09:41:00Z", score: 79, fitLabel: "strong", criteriaVersion: 3, isLatest: false }),
  candidateEvaluation({ id: "e-2", evaluatedAt: "2026-10-20T18:20:00Z", score: 71, fitLabel: "possible", criteriaVersion: 3, isLatest: false }),
  candidateEvaluation({ id: "e-1", evaluatedAt: "2026-10-20T14:36:00Z", score: 48, fitLabel: "weak", criteriaVersion: 3, isLatest: false }),
];

function section(latestEvaluatedAt: string | null = "2026-10-24T09:41:00Z", isShown = true) {
  return <CandidateEvaluations roleId="role-1" candidateId="cand-1" latestEvaluatedAt={latestEvaluatedAt} isShown={isShown} />;
}

function region() {
  return within(screen.getByRole("region", { name: "Evaluations" }));
}

describe("CandidateEvaluations (S6-B11)", () => {
  it("shows skeleton rows inside the section while loading (design frame S4)", () => {
    api.listCandidateEvaluations.mockReturnValue(new Promise(() => {}));
    render(section());
    expect(screen.getByRole("region", { name: "Evaluations" }).getAttribute("aria-busy")).toBe("true");
    expect(region().getByRole("status").textContent).toBe("Loading evaluations");
  });

  it("lists one evaluation with its date, score, label, version, and Latest (design frame S1)", async () => {
    api.listCandidateEvaluations.mockResolvedValue([candidateEvaluation()]);
    render(section());

    expect(await region().findByText("1 evaluation")).toBeTruthy();
    expect(api.listCandidateEvaluations).toHaveBeenCalledWith("role-1", "cand-1");
    const row = region().getByRole("link");
    expect(row.getAttribute("href")).toBe("/roles/role-1/candidates/cand-1/evaluations/eval-1");
    expect(within(row).getByText(formatDateTime("2026-10-24T09:41:00Z"))).toBeTruthy();
    expect(within(row).getByText("86")).toBeTruthy();
    expect(within(row).getByText("Strong match")).toBeTruthy();
    expect(within(row).getByText("Criteria version 4")).toBeTruthy();
    expect(within(row).getByText("Latest")).toBeTruthy();
    expect(row.querySelectorAll("svg.lucide-chevron-right")).toHaveLength(1);
    expect(row.getAttribute("aria-label")).toBe(
      `${formatDateTime("2026-10-24T09:41:00Z")}, Latest, score 86, Strong match, Criteria version 4`,
    );
    expect(region().getByText("1 evaluation").parentElement?.textContent).toBe("1 evaluation · newest first");
  });

  it("lists all five evaluations newest first, Latest on the newest only, with no pagination (S6-AC14)", async () => {
    api.listCandidateEvaluations.mockResolvedValue(five);
    render(section());

    expect(await region().findByText("5 evaluations")).toBeTruthy();
    const rows = region().getAllByRole("link");
    expect(rows.map((row) => row.getAttribute("href")?.split("/").pop())).toEqual(["e-5", "e-4", "e-3", "e-2", "e-1"]);
    expect(rows.map((row) => within(row).queryByText("Latest") !== null)).toEqual([true, false, false, false, false]);
    expect(within(rows[2]).getByText("Criteria version 3")).toBeTruthy();
    expect(rows[1].getAttribute("aria-label")).not.toContain("Latest");
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });

  it("says No evaluations yet while the first evaluation runs (design frame S3, S6-E4)", async () => {
    api.listCandidateEvaluations.mockResolvedValue([]);
    render(section(null));
    expect(await region().findByText("No evaluations yet")).toBeTruthy();
    expect(region().queryByText(/evaluations?$/)).toBeNull();
  });

  it("shows the section error with Try again, inside the section only (design frame S5)", async () => {
    api.listCandidateEvaluations.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(five);
    render(section());

    const alert = await region().findByRole("alert");
    expect(alert.textContent).toContain("Evaluations couldn’t be loaded.");
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await region().findByText("5 evaluations")).toBeTruthy();
  });

  it("reads the list again when the page shows a newer latest evaluation (after a re-evaluation)", async () => {
    api.listCandidateEvaluations.mockResolvedValueOnce(five.slice(1)).mockResolvedValue(five);
    const { rerender } = render(section("2026-10-23T16:12:00Z"));
    expect(await region().findByText("4 evaluations")).toBeTruthy();

    rerender(section("2026-10-24T09:41:00Z"));
    expect(await region().findByText("5 evaluations")).toBeTruthy();
    expect(api.listCandidateEvaluations).toHaveBeenCalledTimes(2);
  });

  it("keeps the marker and the chevron on mobile (design frame V1 at 360)", async () => {
    setScreenWidth(390);
    api.listCandidateEvaluations.mockResolvedValue([candidateEvaluation()]);
    render(section());
    const row = await region().findByRole("link");
    expect(within(row).getByText("Latest")).toBeTruthy();
    expect(row.querySelectorAll("svg.lucide-chevron-right")).toHaveLength(1);
  });
});

// The four evaluations before the newest one, the newest of them then Latest.
const fourBefore = [{ ...five[1], isLatest: true }, ...five.slice(2)];

// The tab stays mounted, hidden, after it is left (keptPanels); showing it again reads silently.
describe("CandidateEvaluations kept mounted: silent refresh on each showing", () => {
  type Rerender = (element: ReactElement) => void;

  function leaveAndReturn(rerender: Rerender) {
    rerender(section(undefined, false));
    rerender(section(undefined, true));
  }

  function deferred() {
    let resolve: (value: unknown) => void = () => {};
    let reject: (reason: unknown) => void = () => {};
    const promise = new Promise((resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    });
    return { promise, resolve, reject };
  }

  it("asks for the list once on the first opening", async () => {
    api.listCandidateEvaluations.mockResolvedValue(five);
    render(section());
    expect(await region().findByText("5 evaluations")).toBeTruthy();
    expect(api.listCandidateEvaluations).toHaveBeenCalledTimes(1);
  });

  it("shows the old list at once on return, with no loading state, and refreshes it once in the background", async () => {
    const refresh = deferred();
    api.listCandidateEvaluations.mockResolvedValueOnce(five).mockReturnValueOnce(refresh.promise);
    const { rerender } = render(section());
    expect(await region().findByText("5 evaluations")).toBeTruthy();

    leaveAndReturn(rerender);
    expect(api.listCandidateEvaluations).toHaveBeenCalledTimes(2);
    expect(region().getAllByRole("link")).toHaveLength(5);
    expect(screen.getByRole("region", { name: "Evaluations" }).getAttribute("aria-busy")).toBe("false");
    expect(screen.queryByRole("status")).toBeNull();

    await act(async () => refresh.resolve(five));
    expect(region().getAllByRole("link")).toHaveLength(5);
  });

  it("keeps the old list and shows no error when the silent refresh fails", async () => {
    const refresh = deferred();
    api.listCandidateEvaluations.mockResolvedValueOnce(five).mockReturnValueOnce(refresh.promise);
    const { rerender } = render(section());
    expect(await region().findByText("5 evaluations")).toBeTruthy();

    leaveAndReturn(rerender);
    await act(async () => refresh.reject(new ApiError("network")));
    expect(region().getByText("5 evaluations")).toBeTruthy();
    expect(region().getAllByRole("link")).toHaveLength(5);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a re-evaluation finished meanwhile after the refresh, with the count and Latest updated", async () => {
    api.listCandidateEvaluations.mockResolvedValueOnce(fourBefore).mockResolvedValueOnce(five);
    const { rerender } = render(section());
    expect(await region().findByText("4 evaluations")).toBeTruthy();

    leaveAndReturn(rerender);
    expect(await region().findByText("5 evaluations")).toBeTruthy();
    const rows = region().getAllByRole("link");
    expect(rows[0].getAttribute("href")?.split("/").pop()).toBe("e-5");
    expect(rows.map((row) => within(row).queryByText("Latest") !== null)).toEqual([true, false, false, false, false]);
  });

  it("starts no second request while a refresh is running", async () => {
    const refresh = deferred();
    api.listCandidateEvaluations.mockResolvedValueOnce(five).mockReturnValueOnce(refresh.promise).mockResolvedValue(five);
    const { rerender } = render(section());
    expect(await region().findByText("5 evaluations")).toBeTruthy();

    leaveAndReturn(rerender);
    leaveAndReturn(rerender);
    expect(api.listCandidateEvaluations).toHaveBeenCalledTimes(2);
    await act(async () => refresh.resolve(five));
  });

  it("reads nothing while hidden, also when a newer latest evaluation arrives meanwhile", async () => {
    api.listCandidateEvaluations.mockResolvedValue(five);
    const { rerender } = render(section("2026-10-23T16:12:00Z"));
    expect(await region().findByText("5 evaluations")).toBeTruthy();

    rerender(section("2026-10-23T16:12:00Z", false));
    rerender(section("2026-10-24T09:41:00Z", false));
    expect(api.listCandidateEvaluations).toHaveBeenCalledTimes(1);
  });

  it("ignores a refresh answer that arrives after the section is gone", async () => {
    const refresh = deferred();
    api.listCandidateEvaluations.mockResolvedValueOnce(five).mockReturnValueOnce(refresh.promise);
    const { rerender, unmount } = render(section());
    expect(await region().findByText("5 evaluations")).toBeTruthy();

    leaveAndReturn(rerender);
    unmount();
    await act(async () => refresh.resolve(fourBefore));
    expect(screen.queryByRole("region", { name: "Evaluations" })).toBeNull();
  });
});
