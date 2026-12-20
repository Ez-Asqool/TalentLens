import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FILTERS } from "@/lib/listQuery";
import { getEvaluation, getVersion, listCandidateEvaluations, listVersionCandidates, listVersions } from "./api";

const request = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api/request", () => request);

// Internal fields a backend must never send (S5-AC25); if one ever did, the mappers drop it.
const INTERNAL = { model: "gpt-5.6-terra", prompt_version: "eval-v2/low" };

beforeEach(() => {
  request.apiRequest.mockReset();
});

function askedPath(): string {
  return request.apiRequest.mock.calls[0][0] as string;
}

describe("History API (architecture.md section 4, Spec 6 endpoints)", () => {
  it("lists the versions of a role, newest first as sent", async () => {
    request.apiRequest.mockResolvedValue({
      role_title: "Senior Backend Engineer",
      current_version: 2,
      versions: [
        { version_number: 2, created_at: "2026-10-10T15:04:00Z", is_current: true, evaluated_candidate_count: 3 },
        { version_number: 1, created_at: "2026-10-02T10:20:00Z", is_current: false, evaluated_candidate_count: 0 },
      ],
    });

    const list = await listVersions("role/1");

    expect(askedPath()).toBe("/roles/role%2F1/versions");
    expect(list).toEqual({
      roleTitle: "Senior Backend Engineer",
      currentVersion: 2,
      versions: [
        { versionNumber: 2, createdAt: "2026-10-10T15:04:00Z", isCurrent: true, evaluatedCandidateCount: 3 },
        { versionNumber: 1, createdAt: "2026-10-02T10:20:00Z", isCurrent: false, evaluatedCandidateCount: 0 },
      ],
    });
    // Only GET requests: History never changes data (S6-B14).
    expect(request.apiRequest.mock.calls[0][1]).toBeUndefined();
  });

  it("reads one version exactly as saved", async () => {
    request.apiRequest.mockResolvedValue({
      role_title: "Senior Backend Engineer",
      version_number: 3,
      created_at: "2026-10-18T14:30:00Z",
      is_current: false,
      evaluated_candidate_count: 4,
      description: "Line one\n\nLine two",
      required_skills: ["Go"],
      preferred_skills: [],
      minimum_years: null,
      custom_criteria: [{ name: "Ownership", description: "Ran a service.", extra: "dropped" }],
    });

    const version = await getVersion("role-1", 3);

    expect(askedPath()).toBe("/roles/role-1/versions/3");
    expect(version).toEqual({
      roleTitle: "Senior Backend Engineer",
      versionNumber: 3,
      createdAt: "2026-10-18T14:30:00Z",
      isCurrent: false,
      evaluatedCandidateCount: 4,
      description: "Line one\n\nLine two",
      requiredSkills: ["Go"],
      preferredSkills: [],
      minimumYears: null,
      customCriteria: [{ name: "Ownership", description: "Ran a service." }],
    });
  });

  it("asks for a version's candidates with the filters, sort, and page of the address, never a status", async () => {
    request.apiRequest.mockResolvedValue({
      candidates: [
        {
          candidate_id: "c-1",
          evaluation_id: "e-1",
          name: "Tomás Herrera",
          email: "tomas@example.com",
          score: 74,
          fit_label: "possible",
          estimated_years: null,
          evaluated_at: "2026-10-16T09:20:00Z",
          newer_version: 4,
          ...INTERNAL,
        },
      ],
      page: 2,
      page_count: 2,
      page_size: 10,
      matching_count: 11,
      total_count: 30,
    });

    const page = await listVersionCandidates("role-1", 2, {
      filters: { ...DEFAULT_FILTERS, fit: "possible", scoreMin: "60", yearsMax: "9" },
      sort: "score_desc",
      page: 2,
    });

    expect(askedPath()).toBe("/roles/role-1/versions/2/candidates?fit=possible&score_min=60&years_max=9&sort=score_desc&page=2");
    expect(page).toEqual({
      candidates: [
        {
          candidateId: "c-1",
          evaluationId: "e-1",
          name: "Tomás Herrera",
          email: "tomas@example.com",
          score: 74,
          fitLabel: "possible",
          estimatedYears: null,
          evaluatedAt: "2026-10-16T09:20:00Z",
          newerVersion: 4,
        },
      ],
      page: 2,
      pageCount: 2,
      pageSize: 10,
      matchingCount: 11,
      totalCount: 30,
    });
  });

  it("asks for the first page with a clean address when nothing is chosen", async () => {
    request.apiRequest.mockResolvedValue({ candidates: [], page: 1, page_count: 1, page_size: 10, matching_count: 0, total_count: 0 });
    await listVersionCandidates("role-1", 1, { filters: DEFAULT_FILTERS, sort: "newest", page: 1 });
    expect(askedPath()).toBe("/roles/role-1/versions/1/candidates");
  });

  it("lists a candidate's evaluations, newest first as sent", async () => {
    request.apiRequest.mockResolvedValue({
      evaluations: [
        { id: "e-2", evaluated_at: "2026-10-24T09:41:00Z", score: 86, fit_label: "strong", criteria_version: 4, is_latest: true, ...INTERNAL },
        { id: "e-1", evaluated_at: "2026-10-20T14:36:00Z", score: 48, fit_label: "weak", criteria_version: 3, is_latest: false },
      ],
    });

    const evaluations = await listCandidateEvaluations("role-1", "cand 1");

    expect(askedPath()).toBe("/roles/role-1/candidates/cand%201/evaluations");
    expect(evaluations).toEqual([
      { id: "e-2", evaluatedAt: "2026-10-24T09:41:00Z", score: 86, fitLabel: "strong", criteriaVersion: 4, isLatest: true },
      { id: "e-1", evaluatedAt: "2026-10-20T14:36:00Z", score: 48, fitLabel: "weak", criteriaVersion: 3, isLatest: false },
    ]);
  });

  it("reads one evaluation in full, without any internal field (S5-AC25)", async () => {
    request.apiRequest.mockResolvedValue({
      id: "e-1",
      candidate_id: "c-1",
      candidate_name: "Priya Raman",
      score: 72,
      fit_label: "possible",
      summary: "Summary",
      strengths: ["A"],
      gaps: [],
      interview_focus: ["B"],
      estimated_years: 6,
      criteria_version: 4,
      evaluated_at: "2026-10-24T10:05:00Z",
      text_truncated: true,
      criteria_outdated: true,
      is_latest: false,
      ...INTERNAL,
    });

    const evaluation = await getEvaluation("role-1", "c-1", "e-1");

    expect(askedPath()).toBe("/roles/role-1/candidates/c-1/evaluations/e-1");
    expect(evaluation).toEqual({
      id: "e-1",
      candidateId: "c-1",
      candidateName: "Priya Raman",
      score: 72,
      fitLabel: "possible",
      summary: "Summary",
      strengths: ["A"],
      gaps: [],
      interviewFocus: ["B"],
      estimatedYears: 6,
      criteriaVersion: 4,
      evaluatedAt: "2026-10-24T10:05:00Z",
      textTruncated: true,
      criteriaOutdated: true,
      isLatest: false,
    });
    expect(JSON.stringify(evaluation)).not.toMatch(/gpt|eval-v\d|model|prompt/);
  });
});
