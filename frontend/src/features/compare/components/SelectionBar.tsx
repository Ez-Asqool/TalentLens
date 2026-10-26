"use client";

import { CircleAlert, Columns3, Info } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/Button";
import { MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import type { ScreenLayout } from "@/lib/useScreenLayout";
import {
  LIMIT_MESSAGE,
  SELECT_RANGE_HINT,
  TOO_FEW_IN_VERSION_HINT,
  notShownText,
  selectedCountText,
} from "../copy";
import { canCompare } from "../selection";
import styles from "./SelectionBar.module.css";

type SelectionBarProps = {
  selectedCount: number;
  // Selected candidates not in the rows on screen (S7-B4, S7-E2).
  notShownCount: number;
  // Every candidate evaluated with the version, for the hint of S7-E1.
  versionCandidateCount: number;
  isLimitShown: boolean;
  announcement: string;
  layout: ScreenLayout;
  onClear: () => void;
  onCompare: () => void;
};

// "N selected", Compare, and Clear selection (S7-B2, S7-B3; docs/design/Compare Screens.dc.html):
// above the table on desktop and tablet, pinned to the bottom of the screen on mobile. Compare is
// unavailable outside MIN_COMPARE_CANDIDATES to MAX_COMPARE_CANDIDATES, but stays focusable and
// reads its reason (aria-disabled); Clear selection is simply disabled when nothing is selected.
export function SelectionBar({
  selectedCount,
  notShownCount,
  versionCandidateCount,
  isLimitShown,
  announcement,
  layout,
  onClear,
  onCompare,
}: SelectionBarProps) {
  const reasonId = useId();
  const hint = hintText(selectedCount, versionCandidateCount, isLimitShown);
  const isAvailable = canCompare(selectedCount);
  const isMobile = layout === "mobile";

  const liveRegion = (
    <p aria-live="polite" className="visually-hidden">
      {announcement}
    </p>
  );
  const notShown = notShownCount > 0 && (
    <span className={styles.notShown}>
      {!isMobile && "· "}
      {notShownText(notShownCount)}
    </span>
  );
  const limit = isLimitShown && (
    <span id={reasonId} className={styles.limit}>
      <CircleAlert aria-hidden="true" size={16} className={styles.icon} />
      {LIMIT_MESSAGE}
    </span>
  );
  const clearButton = (
    <button type="button" onClick={onClear} disabled={selectedCount === 0} className={styles.clear}>
      Clear selection
    </button>
  );
  const compareButton = (
    <Button
      variant="primary"
      icon={Columns3}
      onClick={onCompare}
      unavailableReasonId={isAvailable ? undefined : reasonId}
      describedById={isLimitShown ? reasonId : undefined}
      isFullWidth={isMobile}
      hasTabletTouchTarget
    >
      Compare
    </Button>
  );

  if (isMobile) {
    return (
      <div role="group" aria-label="Selection for comparison" className={styles.pinnedBar}>
        {liveRegion}
        {limit}
        <div className={styles.mobileRow}>
          <span className={styles.mobileCounts}>
            <span className={styles.count}>{selectedCountText(selectedCount)}</span>
            {notShown}
            {hint && (
              <span id={reasonId} className={styles.mobileHint}>
                {hint}
              </span>
            )}
          </span>
          {clearButton}
        </div>
        {compareButton}
      </div>
    );
  }

  return (
    <div role="group" aria-label="Selection for comparison" className={styles.bar}>
      {liveRegion}
      <span className={styles.counts}>
        <span className={styles.count}>{selectedCountText(selectedCount)}</span>
        {notShown}
      </span>
      {hint && (
        <span id={reasonId} className={styles.hint}>
          <Info aria-hidden="true" size={16} className={styles.icon} />
          {hint}
        </span>
      )}
      {limit}
      <span className={styles.spacer} />
      <div className={styles.actions}>
        {clearButton}
        {compareButton}
      </div>
    </div>
  );
}

// The limit message replaces the hint while it is shown. A version with too few candidates to
// compare says so (S7-E1); otherwise the hint asks for MIN to MAX until enough are selected.
function hintText(selectedCount: number, versionCandidateCount: number, isLimitShown: boolean): string | null {
  if (isLimitShown) return null;
  if (versionCandidateCount < MIN_COMPARE_CANDIDATES) return TOO_FEW_IN_VERSION_HINT;
  if (selectedCount < MIN_COMPARE_CANDIDATES) return SELECT_RANGE_HINT;
  return null;
}
