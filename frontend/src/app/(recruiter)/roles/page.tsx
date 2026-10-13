import type { Metadata } from "next";
import { RolesDashboard } from "@/features/roles/components/RolesDashboard";
import { MOCK_SCENARIOS, type MockScenario } from "@/features/roles/mockRoles";

export const metadata: Metadata = {
  title: "Roles · TalentLens",
};

// DEV-ONLY, TEMPORARY (Spec 2): /roles?state=populated|loading|empty|error|max previews the dashboard
// states during development. Remove it with features/roles/mockRoles.ts when the API is connected.
function readMockScenario(stateParam: string | string[] | undefined): MockScenario {
  if (process.env.NODE_ENV !== "development") return "populated";
  return MOCK_SCENARIOS.find((scenario) => scenario === stateParam) ?? "populated";
}

export default async function RolesPage({ searchParams }: PageProps<"/roles">) {
  const { state } = await searchParams;
  const mockScenario = readMockScenario(state);
  return <RolesDashboard key={mockScenario} mockScenario={mockScenario} />;
}
