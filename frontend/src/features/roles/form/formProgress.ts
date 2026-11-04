import { MAX_EXPERIENCE_YEARS } from "@/lib/constants";
import { parseWholeNumber, type RoleFormValues } from "./formValues";

// The step indicator, the readiness line, and the "How applications will be evaluated" summary of
// the role form (S2-B22, D-69, docs/design/Create Role.dc.html).

export type SectionKey = "basics" | "criteria" | "applications";

export const SECTION_KEYS: SectionKey[] = ["basics", "criteria", "applications"];

export const SECTION_LABELS: Record<SectionKey, string> = {
  basics: "Basics",
  criteria: "Criteria",
  applications: "Applications",
};

// The section that shows a message slot (fieldMessages.ts).
export function sectionOfSlot(slot: string): SectionKey {
  if (slot === "title" || slot === "description") return "basics";
  if (slot === "max_applications") return "applications";
  return "criteria";
}

export function errorCountsBySection(slots: string[]): Record<SectionKey, number> {
  const counts: Record<SectionKey, number> = { basics: 0, criteria: 0, applications: 0 };
  slots.forEach((slot) => {
    counts[sectionOfSlot(slot)] += 1;
  });
  return counts;
}

// The required fields that are still empty, in the order of S2-B22. Filled, not valid: the
// readiness line never shows an error before a submit.
export function missingRequiredFields(values: RoleFormValues): string[] {
  const missing: string[] = [];
  if (!values.title.trim()) missing.push("Title");
  if (!values.description.trim()) missing.push("Description");
  if (values.requiredSkills.length === 0) missing.push("Required skills");
  if (!values.maxApplications.trim()) missing.push("Maximum applications");
  return missing;
}

type DoneInput = {
  values: RoleFormValues;
  // Slots with an error, shown or not yet shown: a section with one is never done.
  errorSlots: string[];
  // Applications counts only once the form has changed (S2-B22): its maximum is prefilled.
  isChanged: boolean;
};

export function doneSections({ values, errorSlots, isChanged }: DoneInput): Record<SectionKey, boolean> {
  const errors = errorCountsBySection(errorSlots);
  const isFilled: Record<SectionKey, boolean> = {
    basics: Boolean(values.title.trim()) && Boolean(values.description.trim()),
    criteria: values.requiredSkills.length > 0,
    applications: Boolean(values.maxApplications.trim()) && isChanged,
  };
  return {
    basics: isFilled.basics && errors.basics === 0,
    criteria: isFilled.criteria && errors.criteria === 0,
    applications: isFilled.applications && errors.applications === 0,
  };
}

export function sectionsDoneText(doneCount: number): string {
  return `${doneCount} of ${SECTION_KEYS.length} sections done`;
}

export type Readiness =
  | { kind: "conflict"; lead: string; rest: string }
  | { kind: "noChanges"; lead: string; rest: string }
  | { kind: "missing"; lead: string; rest: string }
  | { kind: "ready"; lead: string; rest: string };

type ReadinessInput = {
  values: RoleFormValues;
  isCreate: boolean;
  isConflict: boolean;
  isChanged: boolean;
};

// The readiness line of S2-B22, first match wins.
export function readinessOf({ values, isCreate, isConflict, isChanged }: ReadinessInput): Readiness {
  if (isConflict) {
    return { kind: "conflict", lead: "This role changed since you opened it. ", rest: "Reload to continue." };
  }
  if (!isCreate && !isChanged) return { kind: "noChanges", lead: "No changes yet", rest: "" };
  const missing = missingRequiredFields(values);
  if (missing.length > 0) {
    const things = missing.length === 1 ? "thing" : "things";
    return { kind: "missing", lead: `${missing.length} ${things} left: `, rest: missing.join(", ") };
  }
  return { kind: "ready", lead: isCreate ? "Ready to create" : "Ready to save", rest: "" };
}

// How many skills or criterion names the summary lists before "+N more" (the design's preview).
const SUMMARY_PREVIEW_COUNT = 3;

export type SummaryRowKey = "requiredSkills" | "preferredSkills" | "minimumYears" | "customCriteria" | "maxApplications";

export type SummaryRow = {
  key: SummaryRowKey;
  label: string;
  value: string;
  // Set values are shown in ink and bold; "Not set yet", "No minimum", and "—" in muted text.
  isSet: boolean;
  chips: string[];
  moreText: string | null;
  names: string | null;
};

function moreText(total: number): string | null {
  return total > SUMMARY_PREVIEW_COUNT ? `+${total - SUMMARY_PREVIEW_COUNT} more` : null;
}

function countRow(key: SummaryRowKey, label: string, count: number): SummaryRow {
  return {
    key,
    label,
    value: count > 0 ? String(count) : "Not set yet",
    isSet: count > 0,
    chips: [],
    moreText: null,
    names: null,
  };
}

function minimumYearsRow(text: string): SummaryRow {
  const years = parseWholeNumber(text);
  const base = { key: "minimumYears" as const, label: "Minimum experience", chips: [], moreText: null, names: null };
  if (years === null) return { ...base, value: "No minimum", isSet: false };
  if (years === "invalid" || years > MAX_EXPERIENCE_YEARS) return { ...base, value: "—", isSet: false };
  return { ...base, value: `${years}+ years`, isSet: true };
}

function criteriaNames(names: string[]): string | null {
  if (names.length === 0) return null;
  const shown = names.slice(0, SUMMARY_PREVIEW_COUNT).join(" · ");
  const more = moreText(names.length);
  return more ? `${shown} · ${more}` : shown;
}

export function summaryRows(values: RoleFormValues): SummaryRow[] {
  const required = values.requiredSkills;
  const names = values.customCriteria.map((criterion) => criterion.name.trim()).filter(Boolean);
  const maximum = values.maxApplications.trim();
  return [
    {
      ...countRow("requiredSkills", "Required skills", required.length),
      chips: required.slice(0, SUMMARY_PREVIEW_COUNT),
      moreText: moreText(required.length),
    },
    countRow("preferredSkills", "Preferred skills", values.preferredSkills.length),
    minimumYearsRow(values.minimumYears),
    { ...countRow("customCriteria", "Custom criteria", values.customCriteria.length), names: criteriaNames(names) },
    {
      key: "maxApplications",
      label: "Maximum applications",
      value: maximum || "Not set yet",
      isSet: Boolean(maximum),
      chips: [],
      moreText: null,
      names: null,
    },
  ];
}

type StepInput = {
  text: string;
  delta: 1 | -1;
  min: number;
  max: number;
  // The minimum years field: one step down from the minimum empties it ("None").
  canBeEmpty: boolean;
};

// One press of a number stepper, as the design does it: an empty field starts at the minimum,
// values stay within min and max, and text that is not a number counts as 0.
export function steppedValue({ text, delta, min, max, canBeEmpty }: StepInput): string {
  const trimmed = text.trim();
  if (trimmed === "") return delta > 0 ? String(min) : "";
  const current = Number.parseInt(trimmed, 10);
  const base = Number.isNaN(current) ? 0 : current;
  if (canBeEmpty && base <= min && delta < 0) return "";
  return String(Math.min(max, Math.max(min, base + delta)));
}

export type StepAvailability = { canDecrease: boolean; canIncrease: boolean };

export function stepAvailability(text: string, min: number, max: number, canBeEmpty: boolean): StepAvailability {
  const trimmed = text.trim();
  if (trimmed === "") return { canDecrease: false, canIncrease: true };
  const current = Number.parseInt(trimmed, 10);
  if (Number.isNaN(current)) return { canDecrease: true, canIncrease: true };
  return { canDecrease: canBeEmpty ? true : current > min, canIncrease: current < max };
}
