"use client";

import { Columns2, RefreshCw, Sparkles, TriangleAlert, UserX } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { getComparison } from "../api";
import { AI_NOTICE, TOO_FEW_LEFT_MESSAGE, criteriaVersionText, loadedAnnouncement, removedText } from "../copy";
import type { Comparison, SelectedCandidate } from "../types";
import { ComparisonTable } from "./ComparisonTable";
import styles from "./Comparison.module.css";

const TITLE_ID = "comparison-title";
const DESCRIPTION_ID = "comparison-description";
// The skeleton's rows: score, years, date, summary, strengths, gaps, focus areas (design frame D1).
const SKELETON_ROWS = 7;

type ComparisonView = { kind: "loading" } | { kind: "error" } | { kind: "loaded"; comparison: Comparison };

type ComparisonDialogProps = {
  roleId: string;
  roleTitle: string;
  versionNumber: number;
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
// until it closes (S7-E4).
export function ComparisonDialog({
  roleId,
  roleTitle,
  versionNumber,
  candidates,
  evaluationHref,
  onClose,
  onVersionMissing,
}: ComparisonDialogProps) {
  const [view, setView] = useState<ComparisonView>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [announcement, announce] = usePoliteAnnouncement();
  // The ids of the request; the selection behind the popup does not change while it is open.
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
        if (error instanceof ApiError && error.kind === "not_found") onVersionMissingRef.current();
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
          {comparison?.roleTitle ?? roleTitle} · {criteriaVersionText(comparison?.versionNumber ?? versionNumber)}
        </p>
      </header>
      {removedIds.length > 0 && <RemovedNotice removedIds={removedIds} candidates={candidates} />}
      {view.kind === "loading" && <ComparisonSkeleton columnCount={candidateIds.length} />}
      {view.kind === "error" && <ComparisonError onRetry={retry} />}
      {comparison?.status === "tooFewLeft" && <TooFewLeft onClose={close} />}
      {comparison?.status === "ready" && (
        <>
          <div tabIndex={0} role="region" aria-label="Comparison table" className={styles.scrollArea}>
            <ComparisonTable
              columns={comparison.columns}
              versionNumber={comparison.versionNumber}
              evaluationHref={evaluationHref}
            />
          </div>
          {/* The comparison never ranks or picks a candidate (S7-B8). */}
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

// Skeleton columns, one per selected candidate (design frame D1).
function ComparisonSkeleton({ columnCount }: { columnCount: number }) {
  return (
    <div aria-busy="true" className={styles.scrollArea}>
      <p role="status" className="visually-hidden">
        Loading comparison
      </p>
      <div
        aria-hidden="true"
        className={styles.skeletonGrid}
        style={{ "--compare-columns": columnCount } as CSSProperties}
      >
        {Array.from({ length: SKELETON_ROWS }, (_, row) => (
          <SkeletonRow key={row} columnCount={columnCount} />
        ))}
      </div>
    </div>
  );
}

function SkeletonRow({ columnCount }: { columnCount: number }) {
  return (
    <>
      <span className={styles.skeletonLabel}>
        <Skeleton width="60%" height="12px" />
      </span>
      {Array.from({ length: columnCount }, (_, column) => (
        <span key={column} className={styles.skeletonCell}>
          <Skeleton width="90%" height="12px" />
          <Skeleton width="70%" height="12px" />
        </span>
      ))}
    </>
  );
}

// "Network error while loading the comparison": a message and Retry; the selection is kept (S7-E5).
function ComparisonError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.stateArea}>
      <StateBlock
        icon={TriangleAlert}
        tone="error"
        title="Comparison couldn’t be loaded"
        description="The connection was interrupted before the comparison arrived. Nothing has been lost."
        isAlert
        isSectionHeading
        isPlain
      >
        <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
          Retry
        </Button>
      </StateBlock>
    </div>
  );
}

// Fewer than MIN_COMPARE_CANDIDATES are left: a message instead of a comparison (S7-B10, S7-AC12).
function TooFewLeft({ onClose }: { onClose: () => void }) {
  return (
    <div role="status" className={styles.stateArea}>
      <StateBlock icon={Columns2} tone="muted" title={TOO_FEW_LEFT_MESSAGE} isSectionHeading isPlain>
        <Button variant="primary" onClick={onClose} hasTabletTouchTarget>
          Close
        </Button>
      </StateBlock>
    </div>
  );
}
