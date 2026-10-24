import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCORE_TICKS } from "@/components/EvaluationResult";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE, MAX_EVALUATIONS_PER_CANDIDATE, MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import { formatTime } from "@/lib/dates";
import { evaluation } from "@/test/candidates";
import { EvaluationPanel, type EvaluationPanelProps } from "./EvaluationPanel";

const api = vi.hoisted(() => ({ reEvaluate: vi.fn() }));
vi.mock("../api", () => api);

const onRefresh = vi.fn<() => Promise<void>>();
const onCandidateMissing = vi.fn();

beforeEach(() => {
  api.reEvaluate.mockResolvedValue(undefined);
  onRefresh.mockResolvedValue(undefined);
});

// The panel props of a candidate in each state of the Spec 5 UI states table.
const STATES = {
  processing: { isProcessing: true, evaluation: null },
  evaluated: {},
  reEvaluating: { isProcessing: true, isReEvaluationRunning: true },
  failed: { isProcessing: false, evaluation: null, lastFailure: { reason: "ai_unavailable", failedAt: "2026-10-22T07:14:00Z" } },
  reEvaluationFailed: { lastFailure: { reason: "timed_out", failedAt: "2026-10-22T07:14:00Z" } },
  limit: { isLimitReached: true },
  older: { evaluation: evaluation({ criteriaOutdated: true, criteriaVersion: 2 }) },
  truncated: { evaluation: evaluation({ textTruncated: true }) },
} satisfies Record<string, Partial<EvaluationPanelProps>>;

function panelProps(changes: Partial<EvaluationPanelProps> = {}): EvaluationPanelProps {
  return {
    roleId: "role-1",
    candidateId: "cand-1",
    isProcessing: false,
    evaluation: evaluation(),
    isReEvaluationRunning: false,
    isLimitReached: false,
    lastFailure: null,
    onRefresh,
    onCandidateMissing,
    ...changes,
  };
}

function renderPanel(changes: Partial<EvaluationPanelProps> = {}) {
  return render(<EvaluationPanel {...panelProps(changes)} />);
}

function panel() {
  return screen.getByRole("region", { name: "Evaluation" });
}

function liveRegion(): HTMLElement {
  return panel().querySelector("[aria-live='polite']") as HTMLElement;
}

function reEvaluateButton(): HTMLButtonElement {
  return within(panel()).getByRole("button", { name: /Re-evaluate|Starting…/ }) as HTMLButtonElement;
}

const NOTICE = "AI-generated assessment. The decision is yours.";

describe("EvaluationPanel: result (S5-B16, S5-AC20, design frames E2 and E3)", () => {
  it("shows score, label, summary, lists, years, meta line, and the notice", () => {
    renderPanel();
    const localTime = formatTime("2026-10-21T07:41:00Z");

    expect(within(panel()).getByText("86")).toBeTruthy();
    expect(within(panel()).getByText("/ 100")).toBeTruthy();
    expect(within(panel()).getByText("Strong match")).toBeTruthy();
    expect(within(panel()).getByText("Experienced backend engineer with ten years in Go and PostgreSQL.")).toBeTruthy();
    expect(within(panel()).getByRole("heading", { name: "Strengths 4" })).toBeTruthy();
    expect(within(panel()).getByRole("heading", { name: "Gaps 2" })).toBeTruthy();
    expect(within(panel()).getByRole("heading", { name: "Interview focus areas 3" })).toBeTruthy();
    expect(within(panel()).getAllByRole("listitem")).toHaveLength(9);
    expect(within(panel()).getByText("10 years")).toBeTruthy();
    expect(within(panel()).getByText("AI estimate")).toBeTruthy();
    expect(within(panel()).getByText(`Evaluated 21 Oct 2026 at ${localTime} · Criteria version 3`)).toBeTruthy();
    expect(within(panel()).getByText(NOTICE)).toBeTruthy();
    expect(reEvaluateButton().textContent).toBe("Re-evaluate");
    expect(reEvaluateButton().getAttribute("aria-disabled")).toBeNull();
    expect(panel().getAttribute("aria-busy")).toBe("false");
  });

  it("shows the fit label the backend sends", () => {
    renderPanel({ evaluation: evaluation({ score: 50, fitLabel: "possible" }) });
    expect(within(panel()).getByText("Possible match")).toBeTruthy();
  });

  it("shows No gaps identified for an empty gaps list (S5-E5)", () => {
    renderPanel({ evaluation: evaluation({ gaps: [] }) });
    expect(within(panel()).getByRole("heading", { name: "Gaps" })).toBeTruthy();
    expect(within(panel()).getByText("No gaps identified")).toBeTruthy();
  });

  it("shows Not estimated, without the AI estimate tag, when years are empty (S4-E17)", () => {
    renderPanel({ evaluation: evaluation({ estimatedYears: null }) });
    expect(within(panel()).getByText("Not estimated")).toBeTruthy();
    expect(within(panel()).queryByText("AI estimate")).toBeNull();
  });

  it("writes 1 year in the singular", () => {
    renderPanel({ evaluation: evaluation({ estimatedYears: 1 }) });
    expect(within(panel()).getByText("1 year")).toBeTruthy();
  });
});

describe("EvaluationPanel: score bar (D-42)", () => {
  it("places the ticks at the fit thresholds from the constants", () => {
    const { container } = renderPanel();
    const ticks = Array.from(container.querySelectorAll<HTMLElement>("[data-tick]"));

    expect(ticks.map((tick) => Number(tick.dataset.tick))).toEqual([FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE]);
    expect(ticks.map((tick) => tick.style.left)).toEqual([
      `${((FIT_POSSIBLE_MIN_SCORE - MIN_SCORE) / (MAX_SCORE - MIN_SCORE)) * 100}%`,
      `${((FIT_STRONG_MIN_SCORE - MIN_SCORE) / (MAX_SCORE - MIN_SCORE)) * 100}%`,
    ]);
    expect(SCORE_TICKS).toEqual([MIN_SCORE, FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE, MAX_SCORE]);
  });

  it("labels the scale with the values of the specs Constants table (0, 50, 75, 100)", () => {
    // constants.test.ts compares every constant with docs/specs.md; this pins the four the bar uses.
    expect(SCORE_TICKS).toEqual([0, 50, 75, 100]);
  });

  it("fills the bar with transform only, to the score's share of the scale", () => {
    const { container } = renderPanel({ evaluation: evaluation({ score: 86 }) });
    const fill = container.querySelector<HTMLElement>(".tl-grow-x");
    expect(fill?.style.transform).toBe("scaleX(0.86)");
    expect(fill?.style.width).toBe("");
  });
});

describe("EvaluationPanel: processing, first evaluation (design frame E1)", () => {
  it("shows Evaluating… with a progress bar, no result and no Re-evaluate", () => {
    renderPanel(STATES.processing);

    expect(within(panel()).getByRole("status").textContent).toContain("Evaluating…");
    expect(within(panel()).getByRole("progressbar", { name: "Evaluating" })).toBeTruthy();
    expect(within(panel()).getByText("The result appears here automatically.")).toBeTruthy();
    expect(within(panel()).queryByRole("button")).toBeNull();
    expect(within(panel()).queryByText("Fit score")).toBeNull();
    expect(panel().getAttribute("aria-busy")).toBe("true");
    expect(within(panel()).getByText(NOTICE)).toBeTruthy();
  });

  it("hides an earlier failure while the run is going (S5-B12)", () => {
    renderPanel({ ...STATES.processing, lastFailure: { reason: "timed_out", failedAt: "2026-10-22T07:14:00Z" } });
    expect(within(panel()).queryByText(/Timed out/)).toBeNull();
    expect(within(panel()).queryByRole("alert")).toBeNull();
  });
});

describe("EvaluationPanel: re-evaluating (S5-B12, S5-B13, design frame E4)", () => {
  it("keeps the previous result with the note, and Re-evaluate unavailable with its reason", () => {
    renderPanel({ ...STATES.reEvaluating, lastFailure: { reason: "timed_out", failedAt: "2026-10-22T07:14:00Z" } });

    expect(within(panel()).getByText("Re-evaluation in progress")).toBeTruthy();
    expect(within(panel()).getByText("86")).toBeTruthy();
    const button = reEvaluateButton();
    expect(button.getAttribute("aria-disabled")).toBe("true");
    const reason = document.getElementById(button.getAttribute("aria-describedby") ?? "");
    expect(reason?.textContent).toBe("A re-evaluation is already running.");
    expect(within(panel()).queryByText(/Re-evaluation failed/)).toBeNull();
    expect(panel().getAttribute("aria-busy")).toBe("true");

    fireEvent.click(button);
    expect(api.reEvaluate).not.toHaveBeenCalled();
  });
});

describe("EvaluationPanel: failed with no result (S5-E1, S5-E14, S5-AC24, design frame E5)", () => {
  it.each([
    ["ai_unavailable", "AI service unavailable", "The AI service didn’t respond. No result was saved. Try again in a few minutes."],
    ["invalid_result", "Could not produce a valid result", "The AI’s answer couldn’t be used. No result was saved. Try again."],
    ["timed_out", "Timed out", "The evaluation took too long and was stopped. No result was saved. Try again."],
    ["openai.APIConnectionError: Connection refused", "Unexpected error", "No result was saved. Try again."],
  ])("shows the text of %s and a primary Re-evaluate", (reason, title, explanation) => {
    renderPanel({ ...STATES.failed, lastFailure: { reason, failedAt: "2026-10-22T07:14:00Z" } });
    const alert = within(panel()).getByRole("alert");

    expect(within(alert).getByText("Evaluation failed")).toBeTruthy();
    expect(within(alert).getByRole("heading", { name: title })).toBeTruthy();
    expect(within(alert).getByText(explanation)).toBeTruthy();
    expect(within(alert).getByRole("button", { name: "Re-evaluate" })).toBeTruthy();
    expect(panel().textContent).not.toContain("openai");
    expect(panel().textContent).not.toContain("Connection refused");
    expect(within(panel()).getAllByRole("button")).toHaveLength(1);
  });

  it("shows the generic safe text when no reason was stored", () => {
    renderPanel({ ...STATES.failed, lastFailure: null });
    expect(within(panel()).getByRole("heading", { name: "Unexpected error" })).toBeTruthy();
  });
});

describe("EvaluationPanel: notes (S5-B10, S5-B12, S5-AC15, S5-AC21, design frames E6 to E10)", () => {
  it("shows the re-evaluation failure with reason and time; Re-evaluate stays available", () => {
    renderPanel(STATES.reEvaluationFailed);
    const localTime = formatTime("2026-10-22T07:14:00Z");

    expect(within(panel()).getByRole("alert").textContent).toBe(
      `Re-evaluation failed: Timed out · 22 Oct 2026 at ${localTime}. The previous result is shown below.`,
    );
    expect(within(panel()).getByText("86")).toBeTruthy();
    expect(reEvaluateButton().getAttribute("aria-disabled")).toBeNull();
  });

  it("names an unknown reason with the generic text in the note", () => {
    renderPanel({ lastFailure: { reason: "something_new", failedAt: "2026-10-22T07:14:00Z" } });
    expect(within(panel()).getByRole("alert").textContent).toContain("Re-evaluation failed: Unexpected error · ");
  });

  it("shows the older-criteria note and the version used in the meta line", () => {
    renderPanel(STATES.older);
    expect(within(panel()).getByText("Based on an older version of the criteria")).toBeTruthy();
    expect(within(panel()).getByText(/· Criteria version 2$/)).toBeTruthy();
  });

  it("shows no older-criteria note for an evaluation of the current version (S5-AC27)", () => {
    renderPanel();
    expect(within(panel()).queryByText("Based on an older version of the criteria")).toBeNull();
    expect(within(panel()).queryByText(/Only part of this CV/)).toBeNull();
  });

  it("shows the truncated note", () => {
    renderPanel(STATES.truncated);
    expect(within(panel()).getByText("Only part of this CV was assessed because it is very long.")).toBeTruthy();
  });

  it("stacks both notes above the result, older criteria first", () => {
    const { container } = renderPanel({ evaluation: evaluation({ criteriaOutdated: true, textTruncated: true }) });
    const text = container.textContent ?? "";
    const older = text.indexOf("Based on an older version of the criteria");
    const truncated = text.indexOf("Only part of this CV was assessed");
    expect(older).toBeGreaterThan(-1);
    expect(older).toBeLessThan(truncated);
    expect(truncated).toBeLessThan(text.indexOf("Fit score"));
  });
});

describe("EvaluationPanel: limit reached (S5-B14, S5-AC18, design frame E7)", () => {
  it("disables Re-evaluate with the limit from MAX_EVALUATIONS_PER_CANDIDATE", () => {
    renderPanel(STATES.limit);
    const button = reEvaluateButton();
    const reason = document.getElementById(button.getAttribute("aria-describedby") ?? "");

    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(reason?.textContent).toBe(
      `This candidate has reached the limit of ${MAX_EVALUATIONS_PER_CANDIDATE} evaluations. Delete the candidate to start over.`,
    );
    fireEvent.click(button);
    expect(api.reEvaluate).not.toHaveBeenCalled();
  });
});

describe("EvaluationPanel: Re-evaluate (S5-B11, S5-AC13, S5-AC17, design frames E11 and E12)", () => {
  it("shows Starting…, re-reads the candidate after the 202, and announces each step", async () => {
    let accept: () => void = () => {};
    api.reEvaluate.mockReturnValueOnce(new Promise<void>((resolve) => (accept = resolve)));
    renderPanel();

    fireEvent.click(reEvaluateButton());
    expect(reEvaluateButton().textContent).toBe("Starting…");
    expect(reEvaluateButton().disabled).toBe(true);
    await waitFor(() => expect(liveRegion().textContent).toBe("Starting re-evaluation."));

    await act(async () => accept());
    expect(api.reEvaluate).toHaveBeenCalledWith("role-1", "cand-1");
    expect(onRefresh).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(liveRegion().textContent).toBe("Re-evaluation in progress."));
  });

  it("announces Evaluating. after a first evaluation had failed", async () => {
    renderPanel(STATES.failed);
    fireEvent.click(within(panel()).getByRole("button", { name: "Re-evaluate" }));
    await waitFor(() => expect(liveRegion().textContent).toBe("Evaluating."));
  });

  it("sends one request for a double click", async () => {
    renderPanel();
    const button = reEvaluateButton();
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    expect(api.reEvaluate).toHaveBeenCalledTimes(1);
  });

  it.each(["evaluation_running", "evaluation_limit_reached"])(
    "re-reads the candidate and shows no error for %s (409)",
    async (code) => {
      api.reEvaluate.mockRejectedValueOnce(new ApiError("unexpected", [], code));
      renderPanel();

      fireEvent.click(reEvaluateButton());
      await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
      expect(within(panel()).queryByRole("alert")).toBeNull();
    },
  );

  it("shows Not found for a missing or someone else's candidate (S5-AC26)", async () => {
    api.reEvaluate.mockRejectedValueOnce(new ApiError("not_found"));
    renderPanel();

    fireEvent.click(reEvaluateButton());
    await waitFor(() => expect(onCandidateMissing).toHaveBeenCalledTimes(1));
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("shows the connection error with Retry, and Retry sends again (E12)", async () => {
    api.reEvaluate.mockRejectedValueOnce(new ApiError("network"));
    renderPanel();

    fireEvent.click(reEvaluateButton());
    const alert = await within(panel()).findByRole("alert");
    expect(alert.textContent).toBe("The re-evaluation couldn’t be started because the connection failed.Retry");
    expect(within(panel()).getByText("86")).toBeTruthy();

    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    expect(api.reEvaluate).toHaveBeenCalledTimes(2);
    expect(within(panel()).queryByRole("alert")).toBeNull();
  });

  it("shows the generic message for another error, never technical text (NFR-26)", async () => {
    api.reEvaluate.mockRejectedValueOnce(new ApiError("unexpected", [], "internal_error"));
    renderPanel();

    fireEvent.click(reEvaluateButton());
    expect((await within(panel()).findByRole("alert")).textContent).toBe("Something went wrong. Please try again.Retry");
  });

  it("shows nothing when the session expired (the user is sent to login)", async () => {
    api.reEvaluate.mockRejectedValueOnce(new SessionExpiredError());
    renderPanel();

    fireEvent.click(reEvaluateButton());
    await waitFor(() => expect(reEvaluateButton().textContent).toBe("Re-evaluate"));
    expect(within(panel()).queryByRole("alert")).toBeNull();
  });

  it("announces Evaluation updated. when a newer evaluation arrives", async () => {
    const { rerender } = renderPanel(STATES.reEvaluating);
    expect(liveRegion().textContent).toBe("");

    rerender(<EvaluationPanel {...panelProps({ evaluation: evaluation({ score: 91, evaluatedAt: "2026-10-24T09:00:00Z" }) })} />);
    await waitFor(() => expect(liveRegion().textContent).toBe("Evaluation updated."));
    expect(within(panel()).getByText("91")).toBeTruthy();
  });
});

describe("EvaluationPanel: plain text only (S5-AC23, S4-E10)", () => {
  it("shows HTML in every evaluation field as typed and adds no element", () => {
    const html = '<script>alert(1)</script><img src=x onerror="alert(2)"><b>bold</b>';
    const { container } = renderPanel({
      evaluation: evaluation({
        summary: `Summary ${html}`,
        strengths: [`Strength ${html}`],
        gaps: [`Gap ${html}`],
        interviewFocus: [`Focus ${html}`],
      }),
    });

    for (const prefix of ["Summary", "Strength", "Gap", "Focus"]) {
      expect(within(panel()).getByText(`${prefix} ${html}`)).toBeTruthy();
    }
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
  });
});

describe("EvaluationPanel: the model and the prompt version never appear (S5-AC25)", () => {
  it.each(Object.entries(STATES))("shows no model or prompt text in the %s state", (_name, state) => {
    const { container } = renderPanel(state);
    expect(container.textContent).not.toMatch(/model|prompt|gpt|eval-v1/i);
  });
});
