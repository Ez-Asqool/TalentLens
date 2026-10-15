import type { Metadata } from "next";
import { RolesDashboard } from "@/features/roles/components/RolesDashboard";
import { MOCK_SCENARIOS, type MockScenario } from "@/features/roles/mockRoles";

export const metadata: Metadata = {
  title: "Roles · TalentLens",
};

// Until the Spec 2 roles API exists no user can have a role, so the dashboard shows its empty
// state by default: the state every new user sees after sign up or log in (S1-AC17).
const DEFAULT_SCENARIO: MockScenario = "empty";

// DEV-ONLY, TEMPORARY (Spec 2): /roles?state=populated|loading|empty|error|max previews the dashboard
// states during development. Remove it with features/roles/mockRoles.ts when the API is connected.
function readMockScenario(stateParam: string | string[] | undefined): MockScenario {
  if (process.env.NODE_ENV !== "development") return DEFAULT_SCENARIO;
  return MOCK_SCENARIOS.find((scenario) => scenario === stateParam) ?? DEFAULT_SCENARIO;
}

export default async function RolesPage({ searchParams }: PageProps<"/roles">) {
  const { state } = await searchParams;
  const mockScenario = readMockScenario(state);
  return <RolesDashboard key={mockScenario} mockScenario={mockScenario} />;
}
