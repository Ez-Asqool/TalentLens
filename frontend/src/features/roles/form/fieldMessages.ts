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
import { formatNumber } from "@/lib/numbers";
import type { RoleFormValues, SkillListName } from "./formValues";
import type { Rule } from "./validation";

// Field paths and rule codes, from the form's own check or from a 422 of the backend, turned into
// the messages of the Copy table (docs/design/Roles and Criteria Screens.dc.html). A field shows
// one message; when several rules are broken, the first of RULE_PRIORITY wins.

export const ENGLISH_ONLY_MESSAGE = "Only English is supported. Please write this field in English.";

const RULE_PRIORITY: Rule[] = [
  "english_only",
  "required",
  "too_short",
  "too_long",
  "too_few",
  "too_many",
  "duplicate",
  "in_both_lists",
  "out_of_range",
  "invalid",
];

const LIST_LABELS: Record<SkillListName, string> = {
  requiredSkills: "Required skills",
  preferredSkills: "Preferred skills",
};

const LIST_BY_FIELD: Record<string, SkillListName> = {
  required_skills: "requiredSkills",
  preferred_skills: "preferredSkills",
};

// Where a message is shown. A skill item's message is shown under its list, because the
// chips have no message of their own.
export function messageSlot(field: string): string {
  const skillItem = /^(required_skills|preferred_skills)\.\d+$/.exec(field);
  return skillItem ? skillItem[1] : field;
}

// The slots in page order: the error summary counts them and focus goes to the first one.
export function slotsInPageOrder(values: RoleFormValues): string[] {
  const criteriaSlots = values.customCriteria.flatMap((_, position) => [
    `custom_criteria.${position}.name`,
    `custom_criteria.${position}.description`,
  ]);
  return [
    "title",
    "description",
    "required_skills",
    "preferred_skills",
    "minimum_years",
    ...criteriaSlots,
    "custom_criteria",
    "max_applications",
  ];
}

export function fieldErrorMessages(
  issues: FieldRuleError[],
  values: RoleFormValues,
): Record<string, string> {
  const ranked = [...issues].sort(
    (first, second) => rulePosition(first.rule) - rulePosition(second.rule),
  );
  const messages: Record<string, string> = {};
  for (const issue of ranked) {
    const slot = messageSlot(issue.field);
    if (messages[slot]) continue;
    const message = messageFor(issue, values);
    if (message) messages[slot] = message;
  }
  return messages;
}

function rulePosition(rule: string): number {
  const position = RULE_PRIORITY.indexOf(rule as Rule);
  return position === -1 ? RULE_PRIORITY.length : position;
}

// The message for one broken rule, or null for a field the form does not have.
export function messageFor(issue: FieldRuleError, values: RoleFormValues): string | null {
  const { field, rule } = issue;
  if (rule === "english_only") return ENGLISH_ONLY_MESSAGE;
  if (field === "title") return titleMessage(rule, values.title.trim().length);
  if (field === "description") return descriptionMessage(rule, values.description.trim().length);
  if (field === "minimum_years") return `Enter a whole number from 0 to ${MAX_EXPERIENCE_YEARS}.`;
  if (field === "max_applications") return `Enter a whole number from 1 to ${MAX_APPLICATIONS_LIMIT}.`;
  if (field === "custom_criteria") return `You’ve added the maximum of ${MAX_CUSTOM_CRITERIA} criteria.`;
  if (field in LIST_BY_FIELD) return skillListMessage(LIST_BY_FIELD[field], rule);

  const skillItem = /^(required_skills|preferred_skills)\.(\d+)$/.exec(field);
  if (skillItem) {
    const list = LIST_BY_FIELD[skillItem[1]];
    return skillItemMessage(list, rule, values[list][Number(skillItem[2])] ?? "");
  }
  const criterion = /^custom_criteria\.(\d+)\.(name|description)$/.exec(field);
  if (criterion) {
    const draft = values.customCriteria[Number(criterion[1])];
    if (!draft) return null;
    return criterion[2] === "name"
      ? criterionNameMessage(rule, draft.name.trim())
      : criterionDescriptionMessage(rule, draft.description.trim().length);
  }
  return null;
}

function titleMessage(rule: string, length: number): string {
  if (rule === "too_long") {
    return `Title must be ${formatNumber(ROLE_TITLE_MAX_LENGTH)} characters or fewer. It’s now ${formatNumber(length)}.`;
  }
  // required, too_short, and the "invalid" fallback (approved Stage B copy).
  return `Title must be at least ${ROLE_TITLE_MIN_LENGTH} characters.`;
}

function descriptionMessage(rule: string, length: number): string {
  if (rule === "too_long") {
    return `Description must be ${formatNumber(ROLE_DESCRIPTION_MAX_LENGTH)} characters or fewer. It’s now ${formatNumber(length)}.`;
  }
  return `Description must be at least ${ROLE_DESCRIPTION_MIN_LENGTH} characters. It’s now ${formatNumber(length)}.`;
}

function skillListMessage(list: SkillListName, rule: string): string {
  if (rule === "too_many") {
    return `You can add up to ${MAX_SKILLS_PER_LIST} ${LIST_LABELS[list].toLowerCase()}.`;
  }
  // too_few, and the fallback for an empty skill item (approved Stage B copy).
  return "Add at least 1 required skill.";
}

export function skillItemMessage(list: SkillListName, rule: string, skill: string): string {
  const otherList: SkillListName = list === "requiredSkills" ? "preferredSkills" : "requiredSkills";
  switch (rule) {
    case "english_only":
      return ENGLISH_ONLY_MESSAGE;
    case "too_long":
      return `Each skill must be ${SKILL_MAX_LENGTH} characters or fewer. This one is ${formatNumber(skill.length)}.`;
    case "duplicate":
      return `“${skill}” is already in this list.`;
    case "in_both_lists":
      return `“${skill}” is already in ${LIST_LABELS[otherList]}. A skill can be in only one list.`;
    case "too_many":
      return skillListMessage(list, rule);
    default:
      return skillListMessage(list, "too_few");
  }
}

function criterionNameMessage(rule: string, name: string): string {
  if (rule === "too_long") {
    return `Name must be ${CUSTOM_CRITERION_NAME_MAX_LENGTH} characters or fewer. It’s now ${formatNumber(name.length)}.`;
  }
  if (rule === "duplicate") return `Another criterion is already named “${name}”. Names must be unique.`;
  return "Enter a name for this criterion.";
}

function criterionDescriptionMessage(rule: string, length: number): string {
  if (rule === "too_long") {
    return `Description must be ${CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH} characters or fewer. It’s now ${formatNumber(length)}.`;
  }
  return "Add a description for this criterion.";
}
