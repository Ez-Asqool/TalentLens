"use client";

import { ChevronDown, CircleAlert } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { FIT_WORDS, type FitLabelCode } from "@/components/FitLabel";
import { MAX_EXPERIENCE_YEARS, MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import {
  ALL,
  MIN_YEARS,
  SORT_ORDERS,
  filterErrorMessage,
  filterErrorSummary,
  rangeValue,
  validateFilters,
  withRangeValue,
  type CandidateStatus,
  type FilterErrors,
  type ListFilters,
  type ListQuery,
  type RangeField,
  type SortOrder,
} from "@/lib/listQuery";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import styles from "./FilterPanel.module.css";

type FilterPanelProps = {
  applied: ListQuery;
  // Errors of the filters in the address (an edited address, or a backend that disagreed).
  addressErrors: FilterErrors;
  // The words of the status select; a list without a status filter (Spec 6, S6-B7) leaves it out.
  statusWords?: Record<CandidateStatus, string>;
  sortWords: Record<SortOrder, string>;
  onApply: (filters: ListFilters, sort: SortOrder) => void;
  onClear: () => void;
  // The collapsible container (S4-B32, S6-B21, D-74): the page owns the open state and draws the
  // shared FiltersButton. It stays mounted while closed, so typed values survive (S4-B28);
  // closed, it is inert and hidden from screen readers.
  isOpen: boolean;
};

// The container's id, for the aria-controls of the Filters button.
export const FILTER_PANEL_ID = "candidate-filters";
// The Apply button's id, so the page can keep focus on it when Apply remounts the panel.
export const FILTER_APPLY_ID = "filter-apply";
// The Clear filters button's id, so the page can keep focus on it when clearing remounts the panel.
export const FILTER_CLEAR_ID = "filter-clear";
const FIELD_ORDER: readonly RangeField[] = ["score_min", "score_max", "years_min", "years_max"];

function fieldId(field: RangeField): string {
  return `filter-${field}`;
}

function errorId(field: RangeField): string {
  return `filter-${field}-error`;
}

// Status, fit label, score range, years range, sort, Apply, and Clear filters (S4-B14 to S4-B22,
// S6-B7, S6-B8). Nothing changes the list until Apply. Errors appear on Apply, then follow the
// typing (design assumption), and focus moves to the first invalid field. The parent remounts the
// panel when the address changes, so it always starts from the applied values.
export function FilterPanel({ applied, addressErrors, statusWords, sortWords, onApply, onClear, isOpen }: FilterPanelProps) {
  const [draft, setDraft] = useState<ListFilters>(applied.filters);
  const [sort, setSort] = useState<SortOrder>(applied.sort);
  const [showErrors, setShowErrors] = useState(Object.keys(addressErrors).length > 0);
  // The backend's errors stay until the recruiter changes a value.
  const [backendErrors, setBackendErrors] = useState<FilterErrors>(addressErrors);
  const [announcement, announce] = usePoliteAnnouncement();

  const errors: FilterErrors = showErrors ? { ...backendErrors, ...validateFilters(draft) } : {};
  const errorCount = Object.keys(errors).length;

  function changeDraft(next: ListFilters) {
    setDraft(next);
    setBackendErrors({});
  }

  // NFR-21, as S2-B23 and S3-B15: after an Apply with errors, focus goes to the first invalid
  // field and the summary is said once in the polite region, never as an alert (CR-18).
  function apply() {
    const found = validateFilters(draft);
    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) {
      setShowErrors(true);
      document.getElementById(fieldId(firstInvalid))?.focus();
      announce(filterErrorSummary(Object.keys({ ...backendErrors, ...found }).length));
      return;
    }
    onApply(draft, sort);
  }

  const fitSelect = (
    <SelectField
      id="filter-fit"
      label="Fit label"
      value={draft.fit}
      options={[[ALL, "All"], ...entries(FIT_WORDS)]}
      onChange={(value) => changeDraft({ ...draft, fit: value as FitLabelCode | typeof ALL })}
    />
  );

  return (
    <section
      aria-label="Filter and sort"
      data-open={isOpen || undefined}
      // Not focusable or clickable from the moment it starts closing; CSS hides it once closed.
      inert={!isOpen}
      aria-hidden={!isOpen || undefined}
      className={styles.section}
    >
      {/* The clipping box: its row of the section's grid grows from 0fr to 1fr, so the panel's
          height opens and closes and the content below moves with it (a named motion exception,
          product owner decision, FilterPanel.module.css). */}
      <div className={styles.clip}>
        <div id={FILTER_PANEL_ID} role="region" aria-label="Filters" className={styles.panel}>
          <div className={`${styles.groups} ${statusWords ? "" : styles.groupsWithoutStatus}`}>
            {statusWords ? (
              <div role="group" aria-labelledby="filter-group-status" className={`${styles.group} ${styles.statusGroup}`}>
                <span id="filter-group-status" className={styles.groupLabel}>
                  Status and fit
                </span>
                <div className={styles.selectPair}>
                  <SelectField
                    id="filter-status"
                    label="Status"
                    value={draft.status}
                    options={[[ALL, "All"], ...entries(statusWords)]}
                    onChange={(value) => changeDraft({ ...draft, status: value as CandidateStatus | typeof ALL })}
                  />
                  {fitSelect}
                </div>
              </div>
            ) : (
              <div role="group" aria-labelledby="filter-group-fit" className={`${styles.group} ${styles.statusGroup}`}>
                <span id="filter-group-fit" className={styles.groupLabel}>
                  Fit
                </span>
                {fitSelect}
              </div>
            )}
            <RangeGroup
              name="score"
              legend="Score"
              minField="score_min"
              maxField="score_max"
              draft={draft}
              errors={errors}
              onChange={changeDraft}
              className={styles.scoreGroup}
            />
            <RangeGroup
              name="years"
              legend="Years · AI estimate"
              minField="years_min"
              maxField="years_max"
              draft={draft}
              errors={errors}
              onChange={changeDraft}
              className={styles.yearsGroup}
            />
            <div className={`${styles.group} ${styles.sortGroup}`}>
              <label htmlFor="filter-sort" className={styles.groupLabel}>
                Sort
              </label>
              <SelectField
                id="filter-sort"
                label="Order"
                labelIsDecoration
                value={sort}
                options={SORT_ORDERS.map((order) => [order, sortWords[order]])}
                onChange={(value) => setSort(value as SortOrder)}
              />
            </div>
          </div>
          <div className={styles.footer}>
            <button id={FILTER_APPLY_ID} type="button" onClick={apply} className={`tl-press ${styles.applyButton}`}>
              Apply
            </button>
            <button id={FILTER_CLEAR_ID} type="button" onClick={onClear} className={`tl-press ${styles.clearButton}`}>
              Clear filters
            </button>
            <span aria-live="polite" className="visually-hidden">
              {announcement}
            </span>
            {errorCount > 0 && (
              <span className={styles.summary}>
                <CircleAlert aria-hidden="true" size={16} />
                {filterErrorSummary(errorCount)}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function entries(words: Record<string, string>): [string, string][] {
  return Object.entries(words);
}

type SelectFieldProps = {
  id: string;
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
  // The Sort group's own heading is the label; "Order" only lines the field up with the others.
  labelIsDecoration?: boolean;
};

function SelectField({ id, label, value, options, onChange, labelIsDecoration = false }: SelectFieldProps) {
  return (
    <div className={styles.field}>
      {labelIsDecoration ? (
        <span aria-hidden="true" className={styles.fieldLabel}>
          {label}
        </span>
      ) : (
        <label htmlFor={id} className={styles.fieldLabel}>
          {label}
        </label>
      )}
      <div className={styles.selectBox}>
        <select
          id={id}
          value={value}
          onChange={(event: ChangeEvent<HTMLSelectElement>) => onChange(event.target.value)}
          className={styles.select}
        >
          {options.map(([optionValue, optionLabel]) => (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" size={16} className={styles.selectChevron} />
      </div>
    </div>
  );
}

type RangeGroupProps = {
  name: string;
  legend: string;
  minField: RangeField;
  maxField: RangeField;
  draft: ListFilters;
  errors: FilterErrors;
  onChange: (filters: ListFilters) => void;
  // Sizes the group in the collapsible layout.
  className: string;
};

function RangeGroup({ name, legend, minField, maxField, draft, errors, onChange, className }: RangeGroupProps) {
  const legendId = `filter-group-${name}`;
  const fields: [RangeField, "Min" | "Max"][] = [
    [minField, "Min"],
    [maxField, "Max"],
  ];
  return (
    <div role="group" aria-labelledby={legendId} className={`${styles.group} ${styles.dividedGroup} ${className}`}>
      <span id={legendId} className={styles.groupLabel}>
        {legend}
      </span>
      <div className={styles.inputPair}>
        {fields.map(([field, label]) => (
          <div key={field} className={styles.field}>
            <label htmlFor={fieldId(field)} className={styles.fieldLabel}>
              {label}
            </label>
            <input
              id={fieldId(field)}
              inputMode="numeric"
              autoComplete="off"
              value={rangeValue(draft, field)}
              placeholder={String(rangeBound(field))}
              onChange={(event) => onChange(withRangeValue(draft, field, event.target.value))}
              aria-invalid={errors[field] ? true : undefined}
              aria-describedby={errors[field] ? errorId(field) : undefined}
              className={styles.input}
            />
          </div>
        ))}
      </div>
      {fields.map(([field, label]) => {
        const rule = errors[field];
        if (!rule) return null;
        return (
          <p key={field} id={errorId(field)} className={`tl-fade-in ${styles.error}`}>
            <span className={styles.errorIconBox}>
              <CircleAlert aria-hidden="true" size={16} />
            </span>
            {label}: {filterErrorMessage(field, rule)}
          </p>
        );
      })}
    </div>
  );
}

// The placeholder shows the end of the allowed range: the lowest for Min, the highest for Max.
function rangeBound(field: RangeField): number {
  if (field === "score_min") return MIN_SCORE;
  if (field === "score_max") return MAX_SCORE;
  if (field === "years_min") return MIN_YEARS;
  return MAX_EXPERIENCE_YEARS;
}
