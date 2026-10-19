import { DEFAULT_MAX_APPLICATIONS } from "@/lib/constants";
import type { RoleContent, RoleDetail } from "../types";

// The role form as typed. Number fields stay text until they are valid.

export type CriterionDraft = {
  // Stable key for React, not sent to the backend.
  key: string;
  name: string;
  description: string;
};

export type RoleFormValues = {
  title: string;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  minimumYears: string;
  customCriteria: CriterionDraft[];
  maxApplications: string;
};

export type SkillListName = "requiredSkills" | "preferredSkills";

let criterionKeySequence = 0;

export function newCriterionKey(): string {
  criterionKeySequence += 1;
  return `criterion-${criterionKeySequence}`;
}

export function emptyFormValues(): RoleFormValues {
  return {
    title: "",
    description: "",
    requiredSkills: [],
    preferredSkills: [],
    minimumYears: "",
    customCriteria: [],
    maxApplications: String(DEFAULT_MAX_APPLICATIONS),
  };
}

export function formValuesFromRole(role: RoleDetail): RoleFormValues {
  return {
    title: role.title,
    description: role.description,
    requiredSkills: [...role.requiredSkills],
    preferredSkills: [...role.preferredSkills],
    minimumYears: role.minimumYears === null ? "" : String(role.minimumYears),
    customCriteria: role.customCriteria.map((criterion) => ({ key: newCriterionKey(), ...criterion })),
    maxApplications: String(role.maxApplications),
  };
}

const WHOLE_NUMBER = /^\d+$/;

// "" is no value; anything that is not digits only is not a whole number.
export function parseWholeNumber(text: string): number | null | "invalid" {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  return WHOLE_NUMBER.test(trimmed) ? Number(trimmed) : "invalid";
}

// The request body. Called only after validation passed, so the numbers are valid.
export function roleContentFromValues(values: RoleFormValues): RoleContent {
  const minimumYears = parseWholeNumber(values.minimumYears);
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    requiredSkills: values.requiredSkills.map((skill) => skill.trim()),
    preferredSkills: values.preferredSkills.map((skill) => skill.trim()),
    minimumYears: typeof minimumYears === "number" ? minimumYears : null,
    customCriteria: values.customCriteria.map((criterion) => ({
      name: criterion.name.trim(),
      description: criterion.description.trim(),
    })),
    maxApplications: Number(values.maxApplications.trim()),
  };
}

export type FormChanges = {
  // The description or a criterion changed: saving creates a version (S2-B4).
  criteriaChanged: boolean;
  // The title or the maximum changed: saved without a version.
  basicsChanged: boolean;
  anyChanged: boolean;
};

// Compared the way the backend compares versions (S2-B4): values trimmed, the order of skills
// ignored, letter case and the order of custom criteria counted. Reordering alone is no change.
export function compareWithSaved(values: RoleFormValues, saved: RoleFormValues): FormChanges {
  const criteriaChanged = criteriaKey(values) !== criteriaKey(saved);
  const basicsChanged = basicsKey(values) !== basicsKey(saved);
  return { criteriaChanged, basicsChanged, anyChanged: criteriaChanged || basicsChanged };
}

function criteriaKey(values: RoleFormValues): string {
  return JSON.stringify([
    values.description.trim(),
    sortedTrimmed(values.requiredSkills),
    sortedTrimmed(values.preferredSkills),
    numberKey(values.minimumYears),
    values.customCriteria.map((criterion) => [criterion.name.trim(), criterion.description.trim()]),
  ]);
}

function basicsKey(values: RoleFormValues): string {
  return JSON.stringify([values.title.trim(), numberKey(values.maxApplications)]);
}

function sortedTrimmed(skills: string[]): string[] {
  return skills.map((skill) => skill.trim()).sort();
}

// "05" and "5" are the same number; text that is not a number is compared as typed.
function numberKey(text: string): string {
  const parsed = parseWholeNumber(text);
  return typeof parsed === "number" ? String(parsed) : text.trim();
}
