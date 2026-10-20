// Element ids of the role form. There is one form per page, so fixed ids are unique.

export const ROLE_FORM_IDS = {
  heading: "role-form-heading",
  title: "role-title",
  description: "role-description",
  descriptionPublic: "role-description-public",
  descriptionCount: "role-description-count",
  descriptionFormat: "role-description-format",
  requiredSkills: "role-required-skills",
  preferredSkills: "role-preferred-skills",
  minimumYears: "role-minimum-years",
  maxApplications: "role-max-applications",
  versionNote: "role-version-note",
} as const;

export function criterionFieldId(position: number, part: "name" | "description"): string {
  return `role-criterion-${position}-${part}`;
}

// The element to focus for each message slot (fieldMessages.ts), so focus can go to the first
// field that needs a change. The list slot of custom criteria focuses the "Add criterion" button,
// which the editor marks with this id.
export const ADD_CRITERION_ID = "role-add-criterion";

export function elementIdForSlot(slot: string): string | null {
  const criterion = /^custom_criteria\.(\d+)\.(name|description)$/.exec(slot);
  if (criterion) return criterionFieldId(Number(criterion[1]), criterion[2] as "name" | "description");
  const ids: Record<string, string> = {
    title: ROLE_FORM_IDS.title,
    description: ROLE_FORM_IDS.description,
    required_skills: ROLE_FORM_IDS.requiredSkills,
    preferred_skills: ROLE_FORM_IDS.preferredSkills,
    minimum_years: ROLE_FORM_IDS.minimumYears,
    custom_criteria: ADD_CRITERION_ID,
    max_applications: ROLE_FORM_IDS.maxApplications,
  };
  return ids[slot] ?? null;
}

// Length counters appear from 90% of the limit (Spec 2 design: 4,500 of 5,000 and 495 of 550).
export const LENGTH_COUNTER_FROM_SHARE = 0.9;
