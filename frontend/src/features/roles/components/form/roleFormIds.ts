import type { SectionKey } from "../../form/formProgress";

// Element ids of the role form. There is one form per page, so fixed ids are unique.

export const ROLE_FORM_IDS = {
  heading: "role-form-heading",
  errorSummary: "role-error-summary",
  title: "role-title",
  description: "role-description",
  descriptionCount: "role-description-count",
  descriptionFormat: "role-description-format",
  requiredSkills: "role-required-skills",
  preferredSkills: "role-preferred-skills",
  minimumYears: "role-minimum-years",
  maxApplications: "role-max-applications",
  versionNote: "role-version-note",
  readiness: "role-readiness",
} as const;

// Each section and its heading: the step indicator scrolls to the section and focuses the heading.
export function sectionId(section: SectionKey): string {
  return `role-section-${section}`;
}

export function sectionHeadingId(section: SectionKey): string {
  return `role-section-${section}-heading`;
}

export function criterionFieldId(position: number, part: "name" | "description"): string {
  return `role-criterion-${position}-${part}`;
}

// The element to focus for each message slot (fieldMessages.ts), so the error summary's links
// reach the field. The list slot of custom criteria focuses the "Add criterion" button, which the
// editor marks with this id.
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

// The criterion number of a criterion slot ("custom_criteria.1.name" is criterion 2), or null.
export function criterionNumberOfSlot(slot: string): number | null {
  const criterion = /^custom_criteria\.(\d+)\./.exec(slot);
  return criterion ? Number(criterion[1]) + 1 : null;
}

// The hidden length text is linked to a field from 90% of its limit (Spec 2 design: 4,500 of
// 5,000 and 495 of 550).
export const LENGTH_COUNTER_FROM_SHARE = 0.9;
