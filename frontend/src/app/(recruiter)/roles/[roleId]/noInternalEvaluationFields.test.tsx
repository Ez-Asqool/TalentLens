import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import { EvaluationPage } from "@/features/history/components/evaluation/EvaluationPage";
import { VersionsListPage } from "@/features/history/components/versions/VersionsListPage";
import { CandidateDetailsWithEvaluation } from "./candidates/[candidateId]/CandidateDetailsWithEvaluation";
import { VersionDetailsWithComparison } from "./history/[versionNumber]/VersionDetailsWithComparison";

// S5-AC25, the visible half: the model and the prompt version never appear on a recruiter page.
// The backend never sends them (Stage A tests). Here every answer of the backend carries them
// anyway, through the real feature api.ts mappers, and no History page or the details page with
// its Evaluations section shows them.

const MODEL = "gpt-5.6-terra";
const PROMPT_VERSION = "eval-v2/low";
const INTERNAL = { model: MODEL, prompt_version: PROMPT_VERSION };

const request = vi.hoisted(() => ({ apiRequest: vi.fn() }));
const browser = vi.hoisted(() => ({ openBlankTab: vi.fn(), showInTab: vi.fn(), startDownload: vi.fn(), hasPdfViewer: () => true }));

vi.mock("@/lib/api/request", () => request);
vi.mock("@/features/candidates/browserTabs", () => browser);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/roles/role-1/history/2",
  useSearchParams: () => new URLSearchParams(""),
}));

const evaluationFields = {
  score: 72,
  fit_label: "possible",
  summary: "Backend engineer with six years in Go.",
  strengths: ["Six years of backend work."],
  gaps: [],
  interview_focus: ["API design for other teams."],
  estimated_years: 6,
  criteria_version: 2,
  evaluated_at: "2026-10-24T10:05:00Z",
  text_truncated: true,
  criteria_outdated: true,
  ...INTERNAL,
};

const ANSWERS: Record<string, unknown> = {
  "/roles/role-1/versions": {
    role_title: "Senior Backend Engineer",
    current_version: 2,
    ...INTERNAL,
    versions: [
      { version_number: 2, created_at: "2026-10-10T15:04:00Z", is_current: true, evaluated_candidate_count: 1, ...INTERNAL },
      { version_number: 1, created_at: "2026-10-02T10:20:00Z", is_current: false, evaluated_candidate_count: 1, ...INTERNAL },
    ],
  },
  "/roles/role-1/versions/2": {
    role_title: "Senior Backend Engineer",
    version_number: 2,
    created_at: "2026-10-10T15:04:00Z",
    is_current: true,
    evaluated_candidate_count: 1,
    description: "A senior backend engineer.",
    required_skills: ["Go"],
    preferred_skills: [],
    minimum_years: 5,
    custom_criteria: [],
    ...INTERNAL,
  },
  "/roles/role-1/versions/2/candidates": {
    candidates: [
      {
        candidate_id: "cand-1",
        evaluation_id: "eval-1",
        name: "Priya Raman",
        email: "priya.raman@example.com",
        score: 72,
        fit_label: "possible",
        estimated_years: 6,
        evaluated_at: "2026-10-24T10:05:00Z",
        newer_version: null,
        ...INTERNAL,
      },
      {
        candidate_id: "cand-2",
        evaluation_id: "eval-2",
        name: "Lena Fischer",
        email: "lena.fischer@example.com",
        score: 64,
        fit_label: "possible",
        estimated_years: null,
        evaluated_at: "2026-10-24T11:15:00Z",
        newer_version: null,
        ...INTERNAL,
      },
    ],
    page: 1,
    page_count: 1,
    page_size: 10,
    matching_count: 2,
    total_count: 2,
    ...INTERNAL,
  },
  "/roles/role-1/versions/2/comparison?candidate_id=cand-1&candidate_id=cand-2": {
    role_title: "Senior Backend Engineer",
    version_number: 2,
    status: "ready",
    candidates: [
      { candidate_id: "cand-1", evaluation_id: "eval-1", name: "Priya Raman", email: "priya.raman@example.com", newer_version: null, ...evaluationFields },
      { candidate_id: "cand-2", evaluation_id: "eval-2", name: "Lena Fischer", email: "lena.fischer@example.com", newer_version: null, ...evaluationFields },
    ],
    removed: [],
    ...INTERNAL,
  },
  "/roles/role-1/candidates/cand-1/evaluations": {
    evaluations: [
      { id: "eval-1", evaluated_at: "2026-10-24T10:05:00Z", score: 72, fit_label: "possible", criteria_version: 2, is_latest: true, ...INTERNAL },
    ],
  },
  "/roles/role-1/candidates/cand-1/evaluations/eval-1": {
    id: "eval-1",
    candidate_id: "cand-1",
    candidate_name: "Priya Raman",
    is_latest: true,
    ...evaluationFields,
  },
  "/roles/role-1/candidates/cand-1": {
    id: "cand-1",
    role_title: "Senior Backend Engineer",
    name: "Priya Raman",
    email: "priya.raman@example.com",
    applied_at: "2026-10-20T11:32:00Z",
    status: "evaluated",
    consent_at: "2026-10-20T11:32:00Z",
    consent_text_version: "2026-10-21",
    cv_text: "Priya Raman\nBackend engineer",
    cv_file_name: "CV - Priya Raman.pdf",
    evaluation: evaluationFields,
    re_evaluation_running: false,
    evaluation_limit_reached: false,
    last_failure: null,
    ...INTERNAL,
  },
  "/roles/role-1/candidates/cand-1/cv-link": { url: "https://storage.test/view", expires_at: "2026-10-24T10:05:00Z" },
};

// Set before each test: the shared setup resets every mock after a test.
beforeEach(() => {
  request.apiRequest.mockImplementation(async (path: string) => {
    if (!(path in ANSWERS)) throw new Error(`Unexpected request ${path}`);
    return ANSWERS[path];
  });
});

function expectNoInternalFields() {
  const text = document.body.textContent ?? "";
  expect(text).not.toContain(MODEL);
  expect(text).not.toContain(PROMPT_VERSION);
  expect(text).not.toMatch(/prompt/i);
  expect(text).not.toMatch(/\bmodel\b/i);
  expect(document.body.innerHTML).not.toContain(MODEL);
  expect(document.body.innerHTML).not.toContain(PROMPT_VERSION);
}

describe("no model or prompt version on any recruiter page (S5-AC25, S6-AC15)", () => {
  it("versions list", async () => {
    render(<VersionsListPage roleId="role-1" />);
    await screen.findByText("2 versions");
    expectNoInternalFields();
  });

  it("version details with its candidates", async () => {
    render(<VersionDetailsWithComparison roleId="role-1" versionParam="2" />);
    await screen.findByRole("link", { name: "Priya Raman" });
    expectNoInternalFields();
  });

  it("comparison popup (Spec 7)", async () => {
    render(<VersionDetailsWithComparison roleId="role-1" versionParam="2" />);
    await screen.findByRole("link", { name: "Priya Raman" });
    screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));

    fireEvent.click(screen.getByRole("button", { name: /Compare/ }));

    await screen.findByRole("region", { name: "Comparison" });
    expectNoInternalFields();
  });

  it("evaluation page", async () => {
    render(<EvaluationPage roleId="role-1" candidateId="cand-1" evaluationId="eval-1" />);
    await screen.findByText("Based on an older version of the criteria");
    expectNoInternalFields();
  });

  it("candidate details with the evaluation panel and the Evaluations section", async () => {
    render(
      <ToastStackProvider>
        <CandidateDetailsWithEvaluation roleId="role-1" candidateId="cand-1" />
      </ToastStackProvider>,
    );
    await screen.findByText("Backend engineer with six years in Go.");
    expectNoInternalFields();
    // The Evaluations section is its own tab (D-63).
    fireEvent.click(screen.getByRole("tab", { name: "Evaluations" }));
    await screen.findByText("1 evaluation");
    expectNoInternalFields();
  });
});
