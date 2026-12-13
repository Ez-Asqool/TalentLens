import { render, screen, within } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import buttonStyles from "@/components/Button.module.css";
import stateStyles from "@/components/StateBlock.module.css";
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

// D-87: the load-error and not-found state of every recruiter page is the shared state block at
// the level of the design. Each page is rendered as its route renders it, inside the real
// (recruiter) layout, with every backend request failing (as RecruiterLayout.test.tsx).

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

type Level = "page" | "area";
type StateCase = { name: string; pathname: string; element: ReactElement; title: string; level: Level };

const ERROR_STATES: StateCase[] = [
  { name: "Roles", pathname: "/roles", element: <RolesDashboard />, title: "Roles couldn’t be loaded", level: "area" },
  { name: "Role", pathname: "/roles/role-1", element: <RolePage roleId="role-1" />, title: "This role couldn’t be loaded", level: "page" },
  // Under the page's hidden h1 "Edit role" (see EditRoleScreen).
  { name: "Edit role", pathname: "/roles/role-1/edit", element: <EditRoleScreen roleId="role-1" />, title: "This role couldn’t be loaded", level: "area" },
  { name: "Candidates", pathname: "/roles/role-1/candidates", element: <CandidateListPage roleId="role-1" />, title: "Candidates couldn’t be loaded", level: "area" },
  {
    name: "Candidate details",
    pathname: "/roles/role-1/candidates/cand-1",
    element: <CandidateDetailsWithEvaluation roleId="role-1" candidateId="cand-1" />,
    title: "Candidate couldn’t be loaded",
    level: "page",
  },
  {
    name: "Evaluation",
    pathname: "/roles/role-1/candidates/cand-1/evaluations/eval-1",
    element: <EvaluationPage roleId="role-1" candidateId="cand-1" evaluationId="eval-1" />,
    title: "Evaluation couldn’t be loaded",
    level: "page",
  },
  { name: "History", pathname: "/roles/role-1/history", element: <VersionsListPage roleId="role-1" />, title: "History couldn’t be loaded", level: "area" },
  {
    name: "Version details",
    pathname: "/roles/role-1/history/2",
    element: <VersionDetailsWithComparison roleId="role-1" versionParam="2" />,
    title: "Version couldn’t be loaded",
    level: "page",
  },
];

const NOT_FOUND_STATES: StateCase[] = ERROR_STATES.filter((state) => state.name !== "Roles").map((state) => ({
  ...state,
  level: "page",
  title: { "Candidate details": "Candidate not found", Evaluation: "Evaluation not found" }[state.name] ?? "Role not found",
}));

const HEADING_OF_LEVEL: Record<Level, 1 | 2> = { page: 1, area: 2 };

function failEveryRequest(kind: ApiErrorKind) {
  request.apiRequest.mockImplementation(() => Promise.reject(new ApiError(kind)));
}

// The block around the state's heading, checked for its level and its icon tile's tone.
async function stateBlock(state: StateCase, tone: "error" | "accent"): Promise<HTMLElement> {
  navigation.pathname = state.pathname;
  render(<RecruiterLayout>{state.element}</RecruiterLayout>);
  const main = screen.getByRole("main");
  const heading = await within(main).findByRole("heading", { level: HEADING_OF_LEVEL[state.level], name: state.title });
  const block = heading.closest("section")!;
  expect(block.classList.contains(stateStyles[state.level])).toBe(true);
  expect(block.querySelector(`.${stateStyles.tile}`)?.classList.contains(stateStyles[tone])).toBe(true);
  return block;
}

beforeEach(() => {
  request.apiRequest.mockReset();
});

describe("Every recruiter page's load error is a state block at its level, with a Primary Try again (D-87)", () => {
  it.each(ERROR_STATES.map((state) => [state.name, state.level, state] as const))("%s: %s level", async (_, __, state) => {
    failEveryRequest("network");
    const block = await stateBlock(state, "error");

    expect(block.getAttribute("role")).toBe("alert");
    const tryAgain = within(block).getByRole("button", { name: "Try again" });
    expect(tryAgain.classList.contains(buttonStyles.primary)).toBe(true);
    expect(within(block).queryByRole("button", { name: "Retry" })).toBeNull();
  });
});

describe("Every recruiter page's Not found is the page-level block with a Primary way back (D-87)", () => {
  it.each(NOT_FOUND_STATES.map((state) => [state.name, state] as const))("%s", async (_, state) => {
    failEveryRequest("not_found");
    const block = await stateBlock(state, "accent");

    expect(block.querySelector("svg.lucide-search-x")).not.toBeNull();
    const [way] = within(block).getAllByRole("link");
    expect(way.classList.contains(buttonStyles.primary)).toBe(true);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
