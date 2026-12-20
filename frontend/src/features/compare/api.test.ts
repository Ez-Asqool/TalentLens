import { beforeEach, describe, expect, it, vi } from "vitest";
import { getComparison } from "./api";

const request = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api/request", () => request);

// Internal fields a backend must never send (S5-AC25); if one ever did, the mapper drops it.
const INTERNAL = { model: "gpt-5.6-terra", prompt_version: "eval-v2/low" };

const columnBody = {
  candidate_id: "c-9",
  evaluation_id: "e-9",
  name: "Kwame Mensah",
  email: "kwame@example.com",
  score: 81,
  fit_label: "strong",
  estimated_years: null,
  evaluated_at: "2026-10-16T09:20:00Z",
  summary: "Summary.",
  strengths: ["A strength."],
  gaps: [],
  interview_focus: ["A focus."],
  newer_version: 4,
};

beforeEach(() => {
  request.apiRequest.mockReset();
});

describe("comparison API (architecture.md section 4, endpoint of Spec 7)", () => {
  it("asks with one candidate_id per selected candidate, in selection order (S7-B6)", async () => {
    request.apiRequest.mockResolvedValue({
      role_title: "Senior Backend Engineer",
      version_number: 2,
      status: "ready",
      candidates: [],
      removed: [],
    });

    await getComparison("role/1", 2, ["c-3", "c-1", "c-2"]);

    expect(request.apiRequest).toHaveBeenCalledTimes(1);
    expect(request.apiRequest.mock.calls[0]).toEqual([
      "/roles/role%2F1/versions/2/comparison?candidate_id=c-3&candidate_id=c-1&candidate_id=c-2",
    ]);
  });

  it("maps the columns in the order sent and drops anything else", async () => {
    request.apiRequest.mockResolvedValue({
      role_title: "Senior Backend Engineer",
      version_number: 2,
      status: "ready",
      candidates: [{ ...columnBody, ...INTERNAL }, { ...columnBody, candidate_id: "c-1", score: 12 }],
      removed: [{ candidate_id: "c-5" }],
      ...INTERNAL,
    });

    const result = await getComparison("role-1", 2, ["c-9", "c-1", "c-5"]);

    expect(result).toEqual({
      roleTitle: "Senior Backend Engineer",
      versionNumber: 2,
      status: "ready",
      columns: [
        {
          candidateId: "c-9",
          evaluationId: "e-9",
          name: "Kwame Mensah",
          email: "kwame@example.com",
          score: 81,
          fitLabel: "strong",
          estimatedYears: null,
          evaluatedAt: "2026-10-16T09:20:00Z",
          summary: "Summary.",
          strengths: ["A strength."],
          gaps: [],
          interviewFocus: ["A focus."],
          newerVersion: 4,
        },
        expect.objectContaining({ candidateId: "c-1", score: 12 }),
      ],
      removedCandidateIds: ["c-5"],
    });
    expect(JSON.stringify(result)).not.toMatch(/eval-v\d/);
  });

  it("maps too_few_left (S7-B10)", async () => {
    request.apiRequest.mockResolvedValue({
      role_title: "Senior Backend Engineer",
      version_number: 2,
      status: "too_few_left",
      candidates: [],
      removed: [{ candidate_id: "c-2" }],
    });

    const result = await getComparison("role-1", 2, ["c-1", "c-2"]);

    expect(result.status).toBe("tooFewLeft");
    expect(result.removedCandidateIds).toEqual(["c-2"]);
  });
});
