import type { FieldRuleError } from "@/lib/api/errors";
import {
  CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH,
  CUSTOM_CRITERION_NAME_MAX_LENGTH,
  MAX_APPLICATIONS_LIMIT,
  MAX_CUSTOM_CRITERIA,
  MAX_EXPERIENCE_YEARS,
  MAX_SKILLS_PER_LIST,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_DESCRIPTION_MIN_LENGTH,
  ROLE_TITLE_MAX_LENGTH,
  ROLE_TITLE_MIN_LENGTH,
  SKILL_MAX_LENGTH,
} from "@/lib/constants";
import { containsNonLatinLetter } from "@/lib/latinScript";
import { parseWholeNumber, type RoleFormValues, type SkillListName } from "./formValues";

// The Spec 2 validation table, checked before sending. It gives the same field paths and rule
// codes as the backend (backend/app/roles/validation.py), so client and server errors are shown
// by the same messages (fieldMessages.ts).

export type Rule =
  | "required"
  | "too_short"
  | "too_long"
  | "too_few"
  | "too_many"
  | "duplicate"
  | "in_both_lists"
  | "english_only"
  | "out_of_range"
  | "invalid";

export const SKILL_LIST_FIELDS: Record<SkillListName, string> = {
  requiredSkills: "required_skills",
  preferredSkills: "preferred_skills",
};

const MIN_REQUIRED_SKILLS = 1;
const MIN_PREFERRED_SKILLS = 0;
const NOT_EMPTY_MIN_LENGTH = 1;
const MIN_APPLICATIONS = 1;
const MIN_EXPERIENCE_YEARS = 0;

export function validateRoleForm(values: RoleFormValues): FieldRuleError[] {
  return [
    ...textErrors("title", values.title, ROLE_TITLE_MIN_LENGTH, ROLE_TITLE_MAX_LENGTH),
    ...textErrors(
      "description",
      values.description,
      ROLE_DESCRIPTION_MIN_LENGTH,
      ROLE_DESCRIPTION_MAX_LENGTH,
    ),
    ...skillListErrors("required_skills", values.requiredSkills, MIN_REQUIRED_SKILLS),
    ...skillListErrors("preferred_skills", values.preferredSkills, MIN_PREFERRED_SKILLS),
    ...skillsInBothListsErrors(values.requiredSkills, values.preferredSkills),
    ...wholeNumberErrors("minimum_years", values.minimumYears, MIN_EXPERIENCE_YEARS, MAX_EXPERIENCE_YEARS, false),
    ...customCriteriaErrors(values),
    ...wholeNumberErrors("max_applications", values.maxApplications, MIN_APPLICATIONS, MAX_APPLICATIONS_LIMIT, true),
  ];
}

function textErrors(field: string, text: string, minLength: number, maxLength: number): FieldRuleError[] {
  const value = text.trim();
  if (!value) return [{ field, rule: "required" }];
  const errors: FieldRuleError[] = [];
  if (value.length < minLength) errors.push({ field, rule: "too_short" });
  if (value.length > maxLength) errors.push({ field, rule: "too_long" });
  if (containsNonLatinLetter(value)) errors.push({ field, rule: "english_only" });
  return errors;
}

// Case-insensitive, like the backend's casefold for the letters of English text.
function skillKey(skill: string): string {
  return skill.trim().toLowerCase();
}

function skillListErrors(field: string, skills: string[], minCount: number): FieldRuleError[] {
  const errors: FieldRuleError[] = [];
  if (skills.length < minCount) errors.push({ field, rule: "too_few" });
  if (skills.length > MAX_SKILLS_PER_LIST) errors.push({ field, rule: "too_many" });
  const seen = new Set<string>();
  skills.forEach((skill, position) => {
    const item = `${field}.${position}`;
    errors.push(...textErrors(item, skill, NOT_EMPTY_MIN_LENGTH, SKILL_MAX_LENGTH));
    if (skill.trim() && seen.has(skillKey(skill))) errors.push({ field: item, rule: "duplicate" });
    seen.add(skillKey(skill));
  });
  return errors;
}

// A skill may be in only one list; the preferred entry is the one reported (S2-E3).
function skillsInBothListsErrors(requiredSkills: string[], preferredSkills: string[]): FieldRuleError[] {
  const requiredKeys = new Set(requiredSkills.map(skillKey));
  return preferredSkills.flatMap((skill, position) =>
    skill.trim() && requiredKeys.has(skillKey(skill))
      ? [{ field: `preferred_skills.${position}`, rule: "in_both_lists" }]
      : [],
  );
}

function wholeNumberErrors(
  field: string,
  text: string,
  minimum: number,
  maximum: number,
  isRequired: boolean,
): FieldRuleError[] {
  const value = parseWholeNumber(text);
  if (value === null) return isRequired ? [{ field, rule: "required" }] : [];
  if (value === "invalid") return [{ field, rule: "invalid" }];
  return value < minimum || value > maximum ? [{ field, rule: "out_of_range" }] : [];
}

function customCriteriaErrors(values: RoleFormValues): FieldRuleError[] {
  const criteria = values.customCriteria;
  const errors: FieldRuleError[] = [];
  if (criteria.length > MAX_CUSTOM_CRITERIA) errors.push({ field: "custom_criteria", rule: "too_many" });
  const seenNames = new Set<string>();
  criteria.forEach((criterion, position) => {
    const item = `custom_criteria.${position}`;
    errors.push(
      ...textErrors(`${item}.name`, criterion.name, NOT_EMPTY_MIN_LENGTH, CUSTOM_CRITERION_NAME_MAX_LENGTH),
      ...textErrors(
        `${item}.description`,
        criterion.description,
        NOT_EMPTY_MIN_LENGTH,
        CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH,
      ),
    );
    const key = criterion.name.trim().toLowerCase();
    if (key && seenNames.has(key)) errors.push({ field: `${item}.name`, rule: "duplicate" });
    seenNames.add(key);
  });
  return errors;
}

// The check run when a skill is added to a list, before it becomes a chip. The order follows
// the design: English, length, duplicate in this list, already in the other list, list full.
export function validateSkillEntry(
  skill: string,
  list: string[],
  otherList: string[],
): Rule | null {
  if (containsNonLatinLetter(skill)) return "english_only";
  if (skill.length > SKILL_MAX_LENGTH) return "too_long";
  if (list.some((existing) => skillKey(existing) === skillKey(skill))) return "duplicate";
  if (otherList.some((existing) => skillKey(existing) === skillKey(skill))) return "in_both_lists";
  if (list.length >= MAX_SKILLS_PER_LIST) return "too_many";
  return null;
}
