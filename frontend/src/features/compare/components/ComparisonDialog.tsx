"use client";

import { Columns2, RefreshCw, Sparkles, TriangleAlert, UserX } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { Dialog } from "@/components/Dialog";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { SessionExpiredError, isNotFound } from "@/lib/api/errors";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { getComparison } from "../api";
import {
  AI_NOTICE,
  SCORE_ORDER_TEXT,
  TOO_FEW_LEFT_MESSAGE,
  comparisonCaption,
  criteriaVersionText,
  loadedAnnouncement,
  removedText,
} from "../copy";
import { rankByScore } from "../ordering";
import type { Comparison, SelectedCandidate } from "../types";
import { ComparisonCards, cardElementId, cardNameId } from "./ComparisonCards";
import { ScoreStrip } from "./ScoreStrip";
import styles from "./Comparison.module.css";

const TITLE_ID = "comparison-title";
const DESCRIPTION_ID = "comparison-description";
const CAPTION_ID = "comparison-caption";
// The bar widths of a skeleton card's rows below its head: experience, gaps, strengths, details
// (Comparison Dialog.dc.html, loading).
const SKELETON_ROWS = [["60%"], ["30%", "100%", "80%"], ["100%", "90%", "70%"], ["40%"]];

type ComparisonView = { kind: "loading" } | { kind: "error" } | { kind: "loaded"; comparison: Comparison };

type ComparisonDialogProps = {
  roleId: string;
  roleTitle: string;
  versionNumber: number;
  // The version's minimum years, null when it has none; the Experience row compares against it
  // (S7-B22). Versions never change, so it is the minimum the evaluations used.
  minimumYears: number | null;
  // The selection when Compare was pressed, in selection order (S7-B6).
  candidates: SelectedCandidate[];
  evaluationHref: (candidateId: string, evaluationId: string) => string;
  // The ids the backend no longer knows leave the selection when the popup closes (design).
  onClose: (removedCandidateIds: string[]) => void;
  // The role or the version is gone: the page shows Not found (S7-B11, S7-E12).
  onVersionMissing: () => void;
};

// The comparison popup (S7-B5 to S7-B12), inside the app's one dialog: focus is trapped, Escape and
// the close button close it, and focus returns to Compare. Read only: the data is loaded when it
// opens and on Retry, and checked again by the backend (S7-B9, S7-B10). What was loaded stays
// until it closes (S7-E4). It mounts on every open, so the rings play every time (S7-B24).
export function ComparisonDialog({
  roleId,
  roleTitle,
  versionNumber,
  minimumYears,
  candidates,
  evaluationHref,
  onClose,
  onVersionMissing,
}: ComparisonDialogProps) {
  const [view, setView] = useState<ComparisonView>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [announcement, announce] = usePoliteAnnouncement();
  // The ids of the request, in selection order; the selection behind the popup does not change
  // while it is open.
  const [candidateIds] = useState(() => candidates.map((candidate) => candidate.candidateId));
  const latestRequestRef = useRef(0);
  const onVersionMissingRef = useRef(onVersionMissing);

  useEffect(() => {
    onVersionMissingRef.current = onVersionMissing;
  }, [onVersionMissing]);

  useEffect(() => {
    const requestId = ++latestRequestRef.current;
    getComparison(roleId, versionNumber, candidateIds).then(
      (comparison) => {
        if (latestRequestRef.current !== requestId) return;
        setView({ kind: "loaded", comparison });
        if (comparison.status === "ready") announce(loadedAnnouncement(comparison.columns.length));
      },
      (error: unknown) => {
        // A session that ended is already on its way to the login page (S7-E11).
        if (latestRequestRef.current !== requestId || error instanceof SessionExpiredError) return;
        if (isNotFound(error)) onVersionMissingRef.current();
        // Anything else, including a refused list of ids, can be tried again (S7-E5).
        else setView({ kind: "error" });
      },
    );
  }, [roleId, versionNumber, candidateIds, attempt, announce]);

  const retry = useCallback(() => {
    setView({ kind: "loading" });
    setAttempt((current) => current + 1);
  }, []);

  const comparison = view.kind === "loaded" ? view.comparison : null;
  const removedIds = comparison?.removedCandidateIds ?? [];
  const close = () => onClose(removedIds);
  // Desktop shows the row-label column; tablet and phone the score strip (S7-B12, S7-B19).
  const isStacked = useScreenLayout() !== "desktop";

  return (
    <Dialog
      role="dialog"
      titleId={TITLE_ID}
      descriptionId={DESCRIPTION_ID}
      size="wide"
      closeLabel="Close comparison"
      onClose={close}
    >
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      <header className={styles.header}>
        <h2 id={TITLE_ID} className={styles.title}>
          Comparison
        </h2>
        <p id={DESCRIPTION_ID} className={styles.subtitle}>
          {comparison?.roleTitle ?? roleTitle} · {criteriaVersionText(comparison?.versionNumber ?? versionNumber)} ·{" "}
          {SCORE_ORDER_TEXT}
        </p>
      </header>
      {removedIds.length > 0 && <RemovedNotice removedIds={removedIds} candidates={candidates} />}
      {view.kind === "loading" && <ComparisonSkeleton cardCount={candidateIds.length} isStacked={isStacked} />}
      {view.kind === "error" && <ComparisonError onRetry={retry} />}
      {comparison?.status === "tooFewLeft" && <TooFewLeft onClose={close} />}
      {comparison?.status === "ready" && (
        <>
          <LoadedComparison
            comparison={comparison}
            isStacked={isStacked}
            minimumYears={minimumYears}
            evaluationHref={evaluationHref}
          />
          {/* The order and the badge come from the stored scores; the recruiter decides (S7-B8). */}
          <p className={styles.aiNotice}>
            <Sparkles aria-hidden="true" size={16} className={styles.accent} />
            {AI_NOTICE}
          </p>
        </>
      )}
    </Dialog>
  );
}

// A removed candidate is named with the name kept in the selection: the backend returns only the
// id, so a deleted candidate and another user's look the same (S7-B10, S1-B6).
function RemovedNotice({ removedIds, candidates }: { removedIds: string[]; candidates: SelectedCandidate[] }) {
  const names = removedIds.flatMap((candidateId) => {
    const candidate = candidates.find((item) => item.candidateId === candidateId);
    return candidate ? [candidate.name] : [];
  });
  return (
    <div role="status" className={styles.removed}>
      {names.map((name, index) => (
        <p key={index} className={styles.removedLine}>
          <UserX aria-hidden="true" size={16} className={styles.removedIcon} />
          <span>{removedText(name)}</span>
        </p>
      ))}
    </div>
  );
}

type LoadedComparisonProps = {
  comparison: Comparison;
  isStacked: boolean;
  minimumYears: number | null;
  evaluationHref: (candidateId: string, evaluationId: string) => string;
};

// The strip and the cards in the one scroll area (S7-E6), both in score order (S7-B21). Choosing
// a strip item scrolls to that card and moves focus to its name (S7-B23).
function LoadedComparison({ comparison, isStacked, minimumYears, evaluationHref }: LoadedComparisonProps) {
  const idPrefix = useId();
  const rankedColumns = useMemo(() => rankByScore(comparison.columns), [comparison.columns]);
  const columnCount = { "--compare-columns": rankedColumns.length } as CSSProperties;

  function goToCard(candidateId: string) {
    document.getElementById(cardElementId(idPrefix, candidateId))?.scrollIntoView({ block: "start" });
    document.getElementById(cardNameId(idPrefix, candidateId))?.focus({ preventScroll: true });
  }

  return (
    <div tabIndex={0} role="region" aria-label="Comparison" aria-describedby={CAPTION_ID} className={styles.scrollArea}>
      <p id={CAPTION_ID} className="visually-hidden">
        {comparisonCaption(rankedColumns.length, comparison.versionNumber)}
      </p>
      <div className={styles.body} style={columnCount}>
        {isStacked && <ScoreStrip rankedColumns={rankedColumns} onChoose={goToCard} />}
        <ComparisonCards
          rankedColumns={rankedColumns}
          minimumYears={minimumYears}
          idPrefix={idPrefix}
          evaluationHref={evaluationHref}
        />
      </div>
    </div>
  );
}

// Skeleton cards, one per selected candidate, after the strip's skeleton on tablet and phone
// (Comparison Dialog.dc.html, loading).
function ComparisonSkeleton({ cardCount, isStacked }: { cardCount: number; isStacked: boolean }) {
  const cards = Array.from({ length: cardCount }, (_, card) => card);
  return (
    <div aria-busy="true" className={styles.scrollArea}>
      <p role="status" className="visually-hidden">
        Loading comparison
      </p>
      <div aria-hidden="true" className={styles.body} style={{ "--compare-columns": cardCount } as CSSProperties}>
        {isStacked && (
          <div className={styles.strip}>
            {cards.map((card) => (
              <span key={card} className={styles.skeletonStripItem}>
                <span className={`${styles.skeletonRing} ${styles.skeletonStripRing}`} />
                <Skeleton width="60%" height="var(--tl-space-1_25)" />
              </span>
            ))}
          </div>
        )}
        <div className={styles.cards}>
          <div className={styles.skeletonLabels}>
            {SKELETON_ROWS.map((_, label) => (
              <Skeleton key={label} width="70%" height="var(--tl-space-1_25)" />
            ))}
          </div>
          {cards.map((card) => (
            <SkeletonCard key={card} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className={styles.skeletonCard}>
      <div className={styles.skeletonHead}>
        <span className={styles.skeletonRing} />
        <span className={styles.skeletonLines}>
          <Skeleton width="70%" height="var(--tl-space-1_75)" />
          <Skeleton width="90%" height="var(--tl-space-1_25)" />
        </span>
      </div>
      {SKELETON_ROWS.map((bars, row) => (
        <div key={row} className={styles.skeletonRow}>
          {bars.map((width, bar) => (
            <Skeleton key={bar} width={width} height="var(--tl-space-1_5)" />
          ))}
        </div>
      ))}
    </div>
  );
}

// The dialog's states are not one of the design's three levels: frameless area-style blocks under
// the dialog's h2, so their titles are h3 (Comparison Dialog.dc.html, D-87).

// "Network error while loading the comparison": a message and Try again; the selection is kept
// (S7-E5). Secondary, as the design draws it.
function ComparisonError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.stateArea}>
      <StateBlock
        level="area"
        headingLevel={3}
        icon={TriangleAlert}
        tone="error"
        title="Comparison couldn’t be loaded"
        description="The connection was interrupted before the comparison arrived. Nothing has been lost."
        isAlert
        isFrameless
        action={{ label: "Try again", icon: RefreshCw, variant: "secondary", onClick: onRetry }}
      />
    </div>
  );
}

// Fewer than MIN_COMPARE_CANDIDATES are left: a message instead of a comparison (S7-B10, S7-AC12).
function TooFewLeft({ onClose }: { onClose: () => void }) {
  return (
    <div role="status" className={styles.stateArea}>
      <StateBlock
        level="area"
        headingLevel={3}
        icon={Columns2}
        tone="muted"
        title={TOO_FEW_LEFT_MESSAGE}
        isFrameless
        action={{ label: "Close", onClick: onClose }}
      />
    </div>
  );
}
