import { render, screen, within } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CandidateListPage } from "@/features/candidates/components/list/CandidateListPage";
import { EvaluationPage } from "@/features/history/components/evaluation/EvaluationPage";
import { VersionsListPage } from "@/features/history/components/versions/VersionsListPage";
import { EditRoleScreen } from "@/features/roles/components/form/EditRoleScreen";
import { RolePage } from "@/features/roles/components/page/RolePage";
import { RolesDashboard } from "@/features/roles/components/RolesDashboard";
import { ApiError, type ApiErrorKind } from "@/lib/api/errors";
import RecruiterLayout from "./layout";
import { CandidateDetailsWithEvaluation } from "./roles/[roleId]/candidates/[candidateId]/CandidateDetailsWithEvaluation";
import { VersionDetailsWithComparison } from "./roles/[roleId]/history/[versionNumber]/VersionDetailsWithComparison";

// UI-AC1: the error and not-found states of every recruiter page are inside the shell. Each page
// is rendered as its route renders it, inside the real (recruiter) layout, with every backend
// request failing. The session check hands over an account at once (it has its own tests).
// Create role loads nothing, so it has no load-error or not-found state.

const navigation = vi.hoisted(() => ({ pathname: "/roles" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/features/auth/components/RecruiterSession", () => ({
  RecruiterSession: ({ children }: { children: (account: object) => ReactNode }) =>
    children({ email: "sara@example.com", fullName: "Sara Lindqvist", logOut: () => {} }),
}));

const request = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api/request", () => request);

type RecruiterPage = { name: string; pathname: string; element: ReactElement };

const PAGES: RecruiterPage[] = [
  { name: "Roles", pathname: "/roles", element: <RolesDashboard /> },
  { name: "Role", pathname: "/roles/role-1", element: <RolePage roleId="role-1" /> },
  { name: "Edit role", pathname: "/roles/role-1/edit", element: <EditRoleScreen roleId="role-1" /> },
  { name: "Candidates", pathname: "/roles/role-1/candidates", element: <CandidateListPage roleId="role-1" /> },
  {
    name: "Candidate details",
    pathname: "/roles/role-1/candidates/cand-1",
    element: <CandidateDetailsWithEvaluation roleId="role-1" candidateId="cand-1" />,
  },
  {
    name: "Evaluation",
    pathname: "/roles/role-1/candidates/cand-1/evaluations/eval-1",
    element: <EvaluationPage roleId="role-1" candidateId="cand-1" evaluationId="eval-1" />,
  },
  { name: "History", pathname: "/roles/role-1/history", element: <VersionsListPage roleId="role-1" /> },
  {
    name: "Version details",
    pathname: "/roles/role-1/history/2",
    element: <VersionDetailsWithComparison roleId="role-1" versionParam="2" />,
  },
];

// The state each page shows when its first request fails with this kind of error.
const ERROR_TITLES: Record<string, string> = {
  Roles: "Roles couldn’t be loaded",
  Role: "This role couldn’t be loaded",
  "Edit role": "This role couldn’t be loaded",
  Candidates: "Candidates couldn’t be loaded",
  "Candidate details": "Candidate couldn’t be loaded",
  Evaluation: "Evaluation couldn’t be loaded",
  History: "History couldn’t be loaded",
  "Version details": "Version couldn’t be loaded",
};

const NOT_FOUND_TITLES: Record<string, string> = {
  Role: "Role not found",
  "Edit role": "Role not found",
  Candidates: "Role not found",
  "Candidate details": "Candidate not found",
  Evaluation: "Evaluation not found",
  History: "Role not found",
  "Version details": "Role not found",
};

function failEveryRequest(kind: ApiErrorKind) {
  request.apiRequest.mockImplementation(() => Promise.reject(new ApiError(kind)));
}

function renderInLayout(page: RecruiterPage) {
  navigation.pathname = page.pathname;
  render(<RecruiterLayout>{page.element}</RecruiterLayout>);
}

// The shell is there: the sidebar beside the one main, which holds the state.
async function expectStateInsideShell(title: string) {
  const main = screen.getByRole("main");
  expect(await within(main).findByRole("heading", { name: title })).toBeTruthy();
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
}

beforeEach(() => {
  request.apiRequest.mockReset();
});

describe("Every recruiter page's error state is inside the shell (UI-B1, UI-AC1)", () => {
  it.each(PAGES.map((page) => [page.name, page] as const))("%s", async (_, page) => {
    failEveryRequest("network");
    renderInLayout(page);

    await expectStateInsideShell(ERROR_TITLES[page.name]);
  });
});

describe("Every recruiter page's not-found state is inside the shell (UI-B1, UI-AC1)", () => {
  it.each(PAGES.filter((page) => page.name in NOT_FOUND_TITLES).map((page) => [page.name, page] as const))(
    "%s",
    async (_, page) => {
      failEveryRequest("not_found");
      renderInLayout(page);

      await expectStateInsideShell(NOT_FOUND_TITLES[page.name]);
    },
  );
});
