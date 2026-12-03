"use client";

import { Check, ChevronDown, CircleAlert, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SELECT_TYPEAHEAD_RESET_MILLISECONDS } from "@/lib/constants";
import { useScreenLayout } from "@/lib/useScreenLayout";
import styles from "./Select.module.css";

export type SelectOption = {
  value: string;
  // The option's words: what typing searches and what screen readers say.
  label: string;
  // Drawn instead of the plain words, for example a fit or status label. It must show `label` as
  // its only text and hide its icons, so the option is named by its words once (NFR-24).
  display?: ReactNode;
  // A short tag after the words, for example "Current" on the latest version.
  badge?: string;
  disabled?: boolean;
  // Why a disabled option cannot be chosen, shown after its words.
  disabledReason?: string;
};

type SelectProps = {
  // The trigger's id; the label, value, list, and options derive their ids from it.
  id: string;
  // The visible field label, also the bottom sheet's title.
  label: string;
  // The accessible name when the visible label is not enough; it must contain the label
  // (Label in Name), for example "Sort order" for the field labelled "Order".
  accessibleLabel?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
  // True while the container that holds the field is closed. The list is rendered into the body,
  // outside that container, so it closes here (UI-B12).
  isHidden?: boolean;
  className?: string;
};

// The shared select (UI-B12, D-86, docs/design/Select.dc.html): a button that opens a listbox.
// From 600px the list floats under the trigger, or above it when there is more room above; below
// 600px it is a bottom sheet that keeps focus inside. Focus stays on the list while it is open and
// the reached option is its aria-activedescendant. Opening is the NFR-28 exception "select-open"
// (Select.module.css); closing is instant.
export function Select({
  id,
  label,
  accessibleLabel,
  value,
  options,
  onChange,
  disabled = false,
  error,
  isHidden = false,
  className,
}: SelectProps) {
  const isSheet = useScreenLayout() === "mobile";
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [showsActiveRing, setShowsActiveRing] = useState(false);
  const [wasHidden, setWasHidden] = useState(isHidden);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const typedRef = useRef("");
  const typedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  if (isHidden !== wasHidden) {
    setWasHidden(isHidden);
    if (isHidden) setIsOpen(false);
  }

  const showsList = isOpen && !disabled;
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[selectedIndex];
  const startIndex = selectedIndex >= 0 ? selectedIndex : firstEnabled(options);
  const labelId = `${id}-label`;
  const nameId = accessibleLabel ? `${id}-name` : labelId;
  const valueId = `${id}-value`;
  const listId = `${id}-list`;
  const errorId = `${id}-error`;

  useLayoutEffect(() => {
    if (!showsList) return;
    if (!isSheet && triggerRef.current && panelRef.current) placePanel(triggerRef.current, panelRef.current);
    listRef.current?.focus({ preventScroll: true });
  }, [showsList, isSheet]);

  // The floating panel is fixed to the viewport, so it follows the trigger on scroll and resize,
  // and closes once the trigger has left the viewport. A press outside closes it.
  useEffect(() => {
    if (!showsList || isSheet) return;
    function follow() {
      const trigger = triggerRef.current;
      const panel = panelRef.current;
      if (!trigger || !panel) return;
      if (isOutOfView(trigger)) setIsOpen(false);
      else placePanel(trigger, panel);
    }
    function followScroll(event: Event) {
      if (event.target instanceof Node && panelRef.current?.contains(event.target)) return;
      follow();
    }
    function closeOnOutsidePress(event: MouseEvent) {
      const target = event.target instanceof Node ? event.target : null;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setIsOpen(false);
    }
    window.addEventListener("resize", follow);
    document.addEventListener("scroll", followScroll, true);
    document.addEventListener("mousedown", closeOnOutsidePress, true);
    return () => {
      window.removeEventListener("resize", follow);
      document.removeEventListener("scroll", followScroll, true);
      document.removeEventListener("mousedown", closeOnOutsidePress, true);
    };
  }, [showsList, isSheet]);

  useEffect(() => {
    if (showsList) document.getElementById(optionId(id, activeIndex))?.scrollIntoView?.({ block: "nearest" });
  }, [showsList, activeIndex, id]);

  useEffect(() => () => clearTimeout(typedTimerRef.current), []);

  function openList(index: number, byKeyboard: boolean) {
    if (disabled) return;
    setActiveIndex(index);
    setShowsActiveRing(byKeyboard);
    setIsOpen(true);
  }

  function closeList(returnsFocus: boolean) {
    setIsOpen(false);
    if (returnsFocus) triggerRef.current?.focus();
  }

  function choose(index: number) {
    const option = options[index];
    if (!option || option.disabled) return;
    if (option.value !== value) onChange(option.value);
    closeList(true);
  }

  function moveTo(index: number) {
    setActiveIndex(index);
    setShowsActiveRing(true);
  }

  // Letters typed within SELECT_TYPEAHEAD_RESET_MILLISECONDS form one search.
  function searchTyped(key: string, fromIndex: number): number {
    clearTimeout(typedTimerRef.current);
    typedRef.current += key.toLowerCase();
    typedTimerRef.current = setTimeout(() => {
      typedRef.current = "";
    }, SELECT_TYPEAHEAD_RESET_MILLISECONDS);
    return matchTyped(options, typedRef.current, fromIndex);
  }

  function openingIndex(key: string): number | null {
    if (key === "ArrowDown" || key === "Enter" || key === " ") return startIndex;
    if (key === "ArrowUp") return selectedIndex >= 0 ? selectedIndex : lastEnabled(options);
    if (key === "Home") return firstEnabled(options);
    if (key === "End") return lastEnabled(options);
    return null;
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const opening = openingIndex(event.key);
    if (opening !== null) {
      event.preventDefault();
      openList(opening, true);
    } else if (isPrintable(event)) {
      event.preventDefault();
      const found = searchTyped(event.key, Math.max(selectedIndex, 0));
      openList(found >= 0 ? found : startIndex, true);
    }
  }

  function movedIndex(key: string): number | null {
    if (key === "ArrowDown") return nextEnabled(options, activeIndex, 1);
    if (key === "ArrowUp") return nextEnabled(options, activeIndex, -1);
    if (key === "Home") return firstEnabled(options);
    if (key === "End") return lastEnabled(options);
    return null;
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const { key } = event;
    const moved = movedIndex(key);
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      choose(activeIndex);
    } else if (key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeList(true);
    } else if (key === "Tab") {
      // Focus goes back to the trigger first, so the browser's Tab moves on from there. In the
      // bottom sheet Tab stays inside instead (handleSheetKeyDown).
      if (!isSheet) closeList(true);
    } else if (moved !== null) {
      event.preventDefault();
      moveTo(moved);
    } else if (isPrintable(event)) {
      event.preventDefault();
      const found = searchTyped(key, activeIndex);
      if (found >= 0) moveTo(found);
    }
  }

  function handleSheetKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeList(true);
    } else if (event.key === "Tab") {
      // The sheet holds two focusable parts, Close and the list: Tab and Shift+Tab swap them.
      event.preventDefault();
      const next = document.activeElement === closeButtonRef.current ? listRef.current : closeButtonRef.current;
      next?.focus();
    }
  }

  const listbox = (
    <ul
      ref={listRef}
      id={listId}
      role="listbox"
      tabIndex={-1}
      aria-labelledby={nameId}
      aria-activedescendant={isEnabled(options, activeIndex) ? optionId(id, activeIndex) : undefined}
      onKeyDown={handleListKeyDown}
      className={styles.list}
    >
      {options.map((option, index) => (
        <li
          key={option.value}
          id={optionId(id, index)}
          role="option"
          aria-selected={index === selectedIndex}
          aria-disabled={option.disabled || undefined}
          data-active={(showsActiveRing && index === activeIndex) || undefined}
          onClick={() => choose(index)}
          className={styles.option}
        >
          <OptionContent option={option} />
          {option.disabled && option.disabledReason && (
            <>
              {" "}
              <span className={styles.reason}>{option.disabledReason}</span>
            </>
          )}
          <Check aria-hidden="true" size={16} className={styles.check} />
        </li>
      ))}
    </ul>
  );

  const sheet = (
    <div className={styles.sheetLayer}>
      <div aria-hidden="true" className={styles.scrim} onClick={() => closeList(true)} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={nameId}
        onKeyDown={handleSheetKeyDown}
        className={styles.sheet}
      >
        <span aria-hidden="true" className={styles.grabber} />
        <div className={styles.sheetHeader}>
          <h2 className={styles.sheetTitle}>{label}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close"
            onClick={() => closeList(true)}
            className={styles.close}
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        {listbox}
      </div>
    </div>
  );

  return (
    <div className={className ? `${styles.field} ${className}` : styles.field}>
      <span id={labelId} aria-hidden={accessibleLabel ? true : undefined} className={styles.label}>
        {label}
      </span>
      {accessibleLabel && (
        <span id={nameId} className="visually-hidden">
          {accessibleLabel}
        </span>
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={showsList}
        aria-controls={listId}
        aria-labelledby={`${nameId} ${valueId}`}
        // A button cannot carry aria-invalid; the error is linked as its description (NFR-23).
        aria-describedby={error ? errorId : undefined}
        data-invalid={error ? true : undefined}
        data-display={selected?.display ? "label" : undefined}
        onClick={() => (showsList ? closeList(false) : openList(startIndex, false))}
        onKeyDown={handleTriggerKeyDown}
        className={styles.trigger}
      >
        <span id={valueId} className={styles.value}>
          {selected && <OptionContent option={selected} />}
        </span>
        <ChevronDown aria-hidden="true" size={16} className={styles.chevron} />
      </button>
      {error && (
        <p id={errorId} className={styles.error}>
          <span className={styles.errorIconBox}>
            <CircleAlert aria-hidden="true" size={16} />
          </span>
          {error}
        </p>
      )}
      {showsList && createPortal(isSheet ? sheet : <div ref={panelRef} className={styles.panel}>{listbox}</div>, document.body)}
    </div>
  );
}

function OptionContent({ option }: { option: SelectOption }) {
  return (
    <>
      {option.display ?? <span className={styles.text}>{option.label}</span>}
      {/* The space keeps the words apart in the accessible name; a flex row does not draw it. */}
      {option.badge && <> <span className={styles.badge}>{option.badge}</span></>}
    </>
  );
}

function optionId(selectId: string, index: number): string {
  return `${selectId}-option-${index}`;
}

function isEnabled(options: SelectOption[], index: number): boolean {
  const option = options[index];
  return option !== undefined && !option.disabled;
}

// The next enabled option from `fromIndex` in `direction`; `fromIndex` itself when there is none.
function nextEnabled(options: SelectOption[], fromIndex: number, direction: 1 | -1): number {
  for (let index = fromIndex + direction; index >= 0 && index < options.length; index += direction) {
    if (isEnabled(options, index)) return index;
  }
  return fromIndex;
}

function firstEnabled(options: SelectOption[]): number {
  return nextEnabled(options, -1, 1);
}

function lastEnabled(options: SelectOption[]): number {
  return nextEnabled(options, options.length, -1);
}

// The first enabled option whose words start with the typed letters, searching onwards from
// `fromIndex` and wrapping. One letter repeated ("sss") cycles through the options starting with it.
function matchTyped(options: SelectOption[], typed: string, fromIndex: number): number {
  const query = /^(.)\1+$/.test(typed) ? typed[0] : typed;
  const start = query.length === 1 ? fromIndex + 1 : fromIndex;
  const count = options.length;
  for (let step = 0; step < count; step += 1) {
    const index = (((start + step) % count) + count) % count;
    if (isEnabled(options, index) && options[index].label.toLowerCase().startsWith(query)) return index;
  }
  return -1;
}

function isPrintable(event: KeyboardEvent): boolean {
  return event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;
}

function isOutOfView(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  return rect.bottom < 0 || rect.top > window.innerHeight;
}

// A spacing token in pixels; 0 where the stylesheet is not loaded (tests).
function tokenPixels(name: string): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
}

// Under the trigger, or above it when the room below is smaller than the panel and there is more
// room above; aligned to the trigger's right edge when it would cross the viewport's right edge.
// Written straight to the panel's style, so following a scroll does not re-render.
function placePanel(trigger: HTMLElement, panel: HTMLElement): void {
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
  const roomBelow = window.innerHeight - rect.bottom;
  const roomAbove = rect.top;
  const opensUp = roomBelow < panel.offsetHeight + tokenPixels("--tl-space-1_5") && roomAbove > roomBelow;
  const alignsEnd =
    rect.left + panel.offsetWidth > viewportWidth - tokenPixels("--tl-space-1") && rect.right - panel.offsetWidth >= 0;
  panel.style.top = opensUp ? "" : `calc(${rect.bottom}px + var(--tl-select-offset))`;
  panel.style.bottom = opensUp ? `calc(${window.innerHeight - rect.top}px + var(--tl-select-offset))` : "";
  panel.style.left = alignsEnd ? "" : `${rect.left}px`;
  panel.style.right = alignsEnd ? `${viewportWidth - rect.right}px` : "";
  panel.style.minWidth = `${rect.width}px`;
  panel.toggleAttribute("data-up", opensUp);
  panel.toggleAttribute("data-end", alignsEnd);
}
