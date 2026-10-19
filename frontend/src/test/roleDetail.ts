import type { RoleDetail } from "@/features/roles/types";

// A role as GET /roles/{id} returns it (after api.ts mapping), with overrides per test.
export function roleDetail(overrides: Partial<RoleDetail> = {}): RoleDetail {
  return {
    id: "role-1",
    title: "Senior Backend Engineer",
    description: "Design, build and run the services behind our scheduling platform.",
    requiredSkills: ["Go", "PostgreSQL"],
    preferredSkills: ["gRPC"],
    minimumYears: 5,
    customCriteria: [{ name: "Production ownership", description: "Has run a service in production." }],
    maxApplications: 50,
    acceptingApplications: true,
    status: "accepting",
    candidateCount: 38,
    publicToken: "k7Q2mX9pR4",
    currentVersion: 2,
    editRevision: 4,
    createdAt: "2026-10-02T09:30:00Z",
    ...overrides,
  };
}
