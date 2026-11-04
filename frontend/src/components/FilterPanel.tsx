"use client";

import { ChevronDown, CircleAlert, SlidersHorizontal } from "lucide-react";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { FIT_WORDS, type FitLabelCode } from "@/components/FitLabel";
import { MAX_EXPERIENCE_YEARS, MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import {
  ALL,
  MIN_YEARS,
  SORT_ORDERS,
  activeFilterCount,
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
import styles from "./FilterPanel.module.css";

type FilterPanelProps = {
  applied: ListQuery;
  // Errors of the filters in the address (an edited address, or a backend that disagreed).
  addressErrors: FilterErrors;
  isMobile: boolean;
  // The words of the status select; a list without a status filter (Spec 6, S6-B7) leaves it out.
  statusWords?: Record<CandidateStatus, string>;
  sortWords: Record<SortOrder, string>;
  onApply: (filters: ListFilters, sort: SortOrder) => void;
  onClear: () => void;
  // Opt-in collapsible container (S4-B32, D-74): the page owns the open state and draws the shared
  // FiltersButton in its count row. It stays mounted while closed, so typed values survive
  // (S4-B28); closed, it is inert and hidden from screen readers. Left out, the panel keeps its
  // earlier behaviour: always shown on desktop and tablet, behind its own toggle on mobile (a
  // version's list until it moves over).
  isOpen?: boolean;
};

// The container's id, for the aria-controls of the Filters button.
export const FILTER_PANEL_ID = "candidate-filters";
// The Apply button's id, so the page can keep focus on it when Apply remounts the panel.
export const FILTER_APPLY_ID = "filter-apply";
const PANEL_ID = FILTER_PANEL_ID;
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
export function FilterPanel({
  applied,
  addressErrors,
  isMobile,
  statusWords,
  sortWords,
  onApply,
  onClear,
  isOpen: collapsibleOpen,
}: FilterPanelProps) {
  const isCollapsible = collapsibleOpen !== undefined;
  const isCollapsedAway = isCollapsible && !collapsibleOpen;
  const [draft, setDraft] = useState<ListFilters>(applied.filters);
  const [sort, setSort] = useState<SortOrder>(applied.sort);
  const [showErrors, setShowErrors] = useState(Object.keys(addressErrors).length > 0);
  // The backend's errors stay until the recruiter changes a value.
  const [backendErrors, setBackendErrors] = useState<FilterErrors>(addressErrors);
  const [isOpen, setIsOpen] = useState(false);

  const errors: FilterErrors = showErrors ? { ...backendErrors, ...validateFilters(draft) } : {};
  const errorCount = Object.keys(errors).length;

  function changeDraft(next: ListFilters) {
    setDraft(next);
    setBackendErrors({});
  }

  function apply() {
    const found = validateFilters(draft);
    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) {
      setShowErrors(true);
      document.getElementById(fieldId(firstInvalid))?.focus();
      return;
    }
    onApply(draft, sort);
  }

  const isPanelShown = isCollapsible || !isMobile || isOpen;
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
      data-open={collapsibleOpen || undefined}
      // Not focusable or clickable from the moment it starts closing; CSS hides it once closed.
      inert={isCollapsedAway}
      aria-hidden={isCollapsedAway || undefined}
      className={`${styles.section} ${isCollapsible ? styles.collapsible : ""}`}
    >
      {isMobile && !isCollapsible && (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={PANEL_ID}
          onClick={() => setIsOpen((current) => !current)}
          className={styles.toggle}
        >
          <SlidersHorizontal aria-hidden="true" size={16} />
          Filters
          {activeFilterCount(applied.filters) > 0 && (
            <span className={styles.activeCount}>{activeFilterCount(applied.filters)} active</span>
          )}
          <span className={styles.toggleSpacer} />
          <span className={styles.toggleSort}>{sortWords[applied.sort]}</span>
          <ChevronDown aria-hidden="true" size={16} className={isOpen ? styles.chevronOpen : styles.chevron} />
        </button>
      )}
      <ClipWhenCollapsible isCollapsible={isCollapsible}>
        <div
          id={PANEL_ID}
          hidden={!isPanelShown}
          role={isCollapsible ? "region" : undefined}
          aria-label={isCollapsible ? "Filters" : undefined}
          className={styles.panel}
        >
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
              // D-74 renames the heading together with the collapse (S4-B33).
              legend={isCollapsible ? "Years · AI estimate" : "Years of experience · AI estimate"}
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
            <button type="button" onClick={onClear} className={`tl-press ${styles.clearButton}`}>
              Clear filters
            </button>
            {errorCount > 0 && (
              <span role="alert" className={styles.summary}>
                <CircleAlert aria-hidden="true" size={16} />
                {filterErrorSummary(errorCount)}
              </span>
            )}
          </div>
        </div>
      </ClipWhenCollapsible>
    </section>
  );
}

// The collapsible container's clipping box: its row of the section's grid grows from 0fr to 1fr,
// so the panel's height opens and closes and the content below moves with it (a named motion
// exception, NFR-28). The earlier layout has no such box.
function ClipWhenCollapsible({ isCollapsible, children }: { isCollapsible: boolean; children: ReactNode }) {
  if (!isCollapsible) return <>{children}</>;
  return <div className={styles.clip}>{children}</div>;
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
