import { newCriterionKey, type RoleFormValues } from "@/features/roles/form/formValues";

// A valid role form, with overrides per test.
export function validValues(overrides: Partial<RoleFormValues> = {}): RoleFormValues {
  return {
    title: "Senior Backend Engineer",
    description: "Build and run the services behind our hiring product.",
    requiredSkills: ["Python", "PostgreSQL"],
    preferredSkills: ["FastAPI"],
    minimumYears: "5",
    customCriteria: [
      { key: newCriterionKey(), name: "Ownership", description: "Has owned a production system." },
    ],
    maxApplications: "50",
    ...overrides,
  };
}
