"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import styles from "./Tabs.module.css";

export type TabItem<Key extends string> = { key: Key; label: string };

type TabsProps<Key extends string> = {
  // The tab list's name for screen readers, for example "Candidate sections".
  label: string;
  tabs: readonly TabItem<Key>[];
  selectedKey: Key;
  // The page keeps the open tab (in `?tab=` on Candidate details, S4-B30); Tabs only reports it.
  onSelect: (key: Key) => void;
  // The content of the selected tab's panel.
  children: ReactNode;
};

// The next tab for a key of the tab pattern, or null for any other key. The arrows wrap around.
function nextTabIndex(key: string, currentIndex: number, count: number): number | null {
  if (key === "ArrowRight") return (currentIndex + 1) % count;
  if (key === "ArrowLeft") return (currentIndex - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

// Equal tab columns with a sliding selected pill (D-63, the design's Candidate Details). Keyboard:
// the arrow keys, Home, and End move focus and selection together; Tab leaves the list for the
// panel, because only the selected tab is in the tab order (NFR-21, NFR-22).
export function Tabs<Key extends string>({ label, tabs, selectedKey, onSelect, children }: TabsProps<Key>) {
  const idPrefix = useId();
  const tabRefs = useRef(new Map<Key, HTMLButtonElement>());
  // The panel animates in only after a switch, not when the page first shows it.
  const [hasSwitched, setHasSwitched] = useState(false);
  const selectedIndex = Math.max(0, tabs.findIndex((tab) => tab.key === selectedKey));
  const tabId = (key: Key) => `${idPrefix}-tab-${key}`;
  const panelId = `${idPrefix}-panel`;

  function select(key: Key) {
    if (key === selectedKey) return;
    setHasSwitched(true);
    onSelect(key);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = nextTabIndex(event.key, selectedIndex, tabs.length);
    if (index === null) return;
    event.preventDefault();
    const key = tabs[index].key;
    tabRefs.current.get(key)?.focus();
    select(key);
  }

  const layout = { "--tl-tab-count": tabs.length, "--tl-tab-index": selectedIndex } as CSSProperties;

  return (
    <div style={layout} className={styles.tabs}>
      <div className={styles.header}>
        <div role="tablist" aria-label={label} onKeyDown={handleKeyDown} className={styles.list}>
          <span aria-hidden="true" className={styles.pillTrack}>
            <span className={styles.pill} />
          </span>
          {tabs.map((tab) => {
            const isSelected = tab.key === selectedKey;
            return (
              <button
                key={tab.key}
                ref={(element) => {
                  if (element) tabRefs.current.set(tab.key, element);
                  else tabRefs.current.delete(tab.key);
                }}
                type="button"
                role="tab"
                id={tabId(tab.key)}
                aria-selected={isSelected}
                aria-controls={isSelected ? panelId : undefined}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => select(tab.key)}
                className={`${styles.tab} ${isSelected ? styles.selected : ""}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div aria-hidden="true" className={styles.segments}>
          {tabs.map((tab) => (
            <span key={tab.key} className={styles.segment} />
          ))}
          <span className={styles.activeSegment} />
        </div>
      </div>
      <div
        key={selectedKey}
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(tabs[selectedIndex].key)}
        tabIndex={0}
        className={hasSwitched ? styles.panelEnter : undefined}
      >
        {children}
      </div>
    </div>
  );
}
