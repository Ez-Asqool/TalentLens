// MOCK: stands in for the roles API until the Spec 2 backend is connected.
// Delete this file, together with the dev-only ?state= switch in app/(recruiter)/roles/page.tsx,
// when the real call is added (it goes through lib/api, D-40).

import type { RoleSummary } from "./types";

export const MOCK_SCENARIOS = ["populated", "loading", "empty", "error", "max"] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

// Newest first, the order the backend returns (S2-B1).
const sampleRoles: RoleSummary[] = [
  {
    id: "senior-backend-engineer",
    title: "Senior Backend Engineer",
    createdAt: "2026-10-02T09:30:00Z",
    acceptingApplications: true,
    applicationCount: 38,
    maxApplications: 50,
  },
  {
    id: "product-designer",
    title: "Product Designer",
    createdAt: "2026-09-24T14:10:00Z",
    acceptingApplications: true,
    applicationCount: 47,
    maxApplications: 50,
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    createdAt: "2026-09-12T11:00:00Z",
    acceptingApplications: true,
    applicationCount: 50,
    maxApplications: 50,
  },
  {
    id: "customer-success-lead",
    title: "Customer Success Lead",
    createdAt: "2026-08-28T08:45:00Z",
    acceptingApplications: false,
    applicationCount: 12,
    maxApplications: 40,
  },
];

const fifthRole: RoleSummary = {
  id: "engineering-manager-platform",
  title: "Engineering Manager, Platform",
  createdAt: "2026-10-06T16:20:00Z",
  acceptingApplications: true,
  applicationCount: 6,
  maxApplications: 30,
};

// Returns a loader shaped like the future API call. The "error" scenario fails on every call,
// so "Try again" shows the loading state and then the error again.
export function createMockRolesLoader(scenario: MockScenario): () => Promise<RoleSummary[]> {
  return () => {
    switch (scenario) {
      case "loading":
        return new Promise<RoleSummary[]>(() => {});
      case "empty":
        return Promise.resolve([]);
      case "max":
        return Promise.resolve([fifthRole, ...sampleRoles]);
      case "error":
        return Promise.reject(new Error("Mock roles request failed"));
      case "populated":
        return Promise.resolve(sampleRoles);
    }
  };
}
