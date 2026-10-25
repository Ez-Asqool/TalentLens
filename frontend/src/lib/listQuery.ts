import type { FitLabelCode } from "@/components/FitLabel";
import { MAX_EXPERIENCE_YEARS, MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import type { FieldRuleError } from "@/lib/api/errors";

// The filters, sort, and page of a candidate list, kept in the page address (S4-B18, S4-B22,
// S6-B9). The address uses the backend's query names, so the list request repeats it as it is.
// Shared by the candidate list (Spec 4) and a version's candidate list (Spec 6), which has no
// status filter (S6-B7).

export type CandidateStatus = "processing" | "evaluated" | "failed";
type FitLabel = FitLabelCode;
// Spec 4 names the first order "Newest first", Spec 6 "Newest evaluation first"; the codes match.
export type SortOrder = "newest" | "score_desc" | "score_asc";

export const ALL = "all";
export const FIRST_PAGE = 1;
// Years of experience start at 0 (S4-B17); not a Constants table entry.
export const MIN_YEARS = 0;

const STATUSES: readonly CandidateStatus[] = ["processing", "evaluated", "failed"];
const FIT_LABELS: readonly FitLabel[] = ["strong", "possible", "weak"];
export const SORT_ORDERS: readonly SortOrder[] = ["newest", "score_desc", "score_asc"];
export const DEFAULT_SORT: SortOrder = "newest";

// The range inputs keep the text as typed, so an invalid value can be shown with its message.
export type ListFilters = {
  status: CandidateStatus | typeof ALL;
  fit: FitLabel | typeof ALL;
  scoreMin: string;
  scoreMax: string;
  yearsMin: string;
  yearsMax: string;
};

export type ListQuery = {
  filters: ListFilters;
  sort: SortOrder;
  page: number;
};

export const DEFAULT_FILTERS: ListFilters = {
  status: ALL,
  fit: ALL,
  scoreMin: "",
  scoreMax: "",
  yearsMin: "",
  yearsMax: "",
};

// The four range inputs, named as the backend names them in its field errors.
export type RangeField = "score_min" | "score_max" | "years_min" | "years_max";
export const RANGE_FIELDS: readonly RangeField[] = ["score_min", "score_max", "years_min", "years_max"];

const FILTER_KEY_BY_FIELD: Record<RangeField, "scoreMin" | "scoreMax" | "yearsMin" | "yearsMax"> = {
  score_min: "scoreMin",
  score_max: "scoreMax",
  years_min: "yearsMin",
  years_max: "yearsMax",
};

export function rangeValue(filters: ListFilters, field: RangeField): string {
  return filters[FILTER_KEY_BY_FIELD[field]];
}

export function withRangeValue(filters: ListFilters, field: RangeField, value: string): ListFilters {
  return { ...filters, [FILTER_KEY_BY_FIELD[field]]: value };
}

// ── Address ─────────────────────────────────────────────────────────────

type ParsedQuery = {
  query: ListQuery;
  // A value was replaced by its default (unknown status, fit, or sort; a bad page), so the address
  // should be rewritten to what the list shows.
  needsRewrite: boolean;
};

type ParseOptions = {
  // False for a version's candidate list: a status in the address is ignored and removed from it,
  // never an error (S6-B17).
  hasStatusFilter: boolean;
};

export function parseListQuery(params: URLSearchParams, options: ParseOptions = { hasStatusFilter: true }): ParsedQuery {
  const status: { value: CandidateStatus | typeof ALL; replaced: boolean } = options.hasStatusFilter
    ? oneOf(params.get("status"), STATUSES, ALL)
    : { value: ALL, replaced: params.has("status") };
  const fit = oneOf(params.get("fit"), FIT_LABELS, ALL);
  const sort = oneOf(params.get("sort"), SORT_ORDERS, DEFAULT_SORT);
  const page = pageNumber(params.get("page"));
  const query: ListQuery = {
    filters: {
      status: status.value,
      fit: fit.value,
      scoreMin: params.get("score_min") ?? "",
      scoreMax: params.get("score_max") ?? "",
      yearsMin: params.get("years_min") ?? "",
      yearsMax: params.get("years_max") ?? "",
    },
    sort: sort.value,
    page: page.value,
  };
  return { query, needsRewrite: status.replaced || fit.replaced || sort.replaced || page.replaced };
}

// Defaults are left out, so a list with nothing chosen has a clean address.
export function listQueryToSearch(query: ListQuery): string {
  const params = new URLSearchParams();
  const { filters } = query;
  if (filters.status !== ALL) params.set("status", filters.status);
  if (filters.fit !== ALL) params.set("fit", filters.fit);
  for (const field of RANGE_FIELDS) {
    const value = rangeValue(filters, field).trim();
    if (value !== "") params.set(field, value);
  }
  if (query.sort !== DEFAULT_SORT) params.set("sort", query.sort);
  if (query.page !== FIRST_PAGE) params.set("page", String(query.page));
  return params.toString();
}

function oneOf<Value extends string>(
  raw: string | null,
  allowed: readonly Value[],
  fallback: Value,
): { value: Value; replaced: boolean } {
  if (raw === null || raw === "" || raw === fallback) return { value: fallback, replaced: false };
  const value = allowed.find((candidate) => candidate === raw);
  return value ? { value, replaced: false } : { value: fallback, replaced: true };
}

// A page that is not a whole number of at least 1 gives page 1 (S4-E16). A page beyond the last
// is brought back by the backend, which answers with the page it shows.
function pageNumber(raw: string | null): { value: number; replaced: boolean } {
  if (raw === null) return { value: FIRST_PAGE, replaced: false };
  const page = /^[0-9]+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(page) || page < FIRST_PAGE) return { value: FIRST_PAGE, replaced: true };
  return { value: page, replaced: false };
}

// ── Validation (S4-B17), the same rules as the backend's candidates/validation.py ──

export type FilterRule = "not_whole_number" | "out_of_range" | "min_above_max";
export type FilterErrors = Partial<Record<RangeField, FilterRule>>;

// ASCII digits only, with an optional minus sign so a negative number gets the range message.
const WHOLE_NUMBER = /^-?[0-9]+$/;

export function validateFilters(filters: ListFilters): FilterErrors {
  return {
    ...validateRange(filters, "score_min", "score_max", MIN_SCORE, MAX_SCORE),
    ...validateRange(filters, "years_min", "years_max", MIN_YEARS, MAX_EXPERIENCE_YEARS),
  };
}

function validateRange(
  filters: ListFilters,
  minField: RangeField,
  maxField: RangeField,
  lowest: number,
  highest: number,
): FilterErrors {
  const errors: FilterErrors = {};
  const minimum = wholeNumber(rangeValue(filters, minField), lowest, highest);
  const maximum = wholeNumber(rangeValue(filters, maxField), lowest, highest);
  if (minimum.rule) errors[minField] = minimum.rule;
  if (maximum.rule) errors[maxField] = maximum.rule;
  if (minimum.value !== null && maximum.value !== null && minimum.value > maximum.value) {
    // Shown on the minimum field, like the backend (S4-B17).
    errors[minField] = "min_above_max";
  }
  return errors;
}

function wholeNumber(raw: string, lowest: number, highest: number): { value: number | null; rule?: FilterRule } {
  const text = raw.trim();
  if (text === "") return { value: null };
  if (!WHOLE_NUMBER.test(text)) return { value: null, rule: "not_whole_number" };
  const value = Number(text);
  if (value < lowest || value > highest) return { value: null, rule: "out_of_range" };
  return { value };
}

export function hasFilterErrors(errors: FilterErrors): boolean {
  return Object.keys(errors).length > 0;
}

const FILTER_RULES: readonly FilterRule[] = ["not_whole_number", "out_of_range", "min_above_max"];

// The field errors of a backend `validation_failed` answer, for when the two sides disagree.
// Unknown fields and rules are left out (the status, fit, and sort are never sent invalid).
export function filterErrorsFromApi(fields: FieldRuleError[]): FilterErrors {
  const errors: FilterErrors = {};
  for (const { field, rule } of fields) {
    const rangeField = RANGE_FIELDS.find((candidate) => candidate === field);
    const filterRule = FILTER_RULES.find((candidate) => candidate === rule);
    if (rangeField && filterRule) errors[rangeField] = filterRule;
  }
  return errors;
}

// The messages of the design copy, built from the constants (S4-B17).
export function filterErrorMessage(field: RangeField, rule: FilterRule): string {
  if (rule === "not_whole_number") return "Enter a whole number.";
  if (rule === "min_above_max") return "Minimum must not be more than maximum.";
  return field.startsWith("score")
    ? `Enter a score from ${MIN_SCORE} to ${MAX_SCORE}.`
    : `Enter years from ${MIN_YEARS} to ${MAX_EXPERIENCE_YEARS}.`;
}

export function filterErrorSummary(count: number): string {
  return count === 1
    ? "1 filter needs a fix before it can be applied."
    : `${count} filters need a fix before they can be applied.`;
}

// How many filter groups are in use, for the mobile "Filters · N active" toggle.
export function activeFilterCount(filters: ListFilters): number {
  const groups = [
    filters.status !== ALL,
    filters.fit !== ALL,
    filters.scoreMin.trim() !== "" || filters.scoreMax.trim() !== "",
    filters.yearsMin.trim() !== "" || filters.yearsMax.trim() !== "",
  ];
  return groups.filter(Boolean).length;
}
