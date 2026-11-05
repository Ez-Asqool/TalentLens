"use client";

import { Columns2, RefreshCw, Sparkles, TriangleAlert, UserX } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { initialsOf } from "@/lib/initials";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { getComparison } from "../api";
import {
  AI_NOTICE,
  TOO_FEW_LEFT_MESSAGE,
  candidateButtonNames,
  comparisonCaption,
  criteriaVersionText,
  loadedAnnouncement,
  removedText,
} from "../copy";
import type { Comparison, ComparisonColumn, SelectedCandidate } from "../types";
import { ComparisonCards } from "./ComparisonCards";
import styles from "./Comparison.module.css";

const TITLE_ID = "comparison-title";
const DESCRIPTION_ID = "comparison-description";
const CAPTION_ID = "comparison-caption";
// The bar widths of the skeleton's parts below the ring: years, date, summary, strengths, gaps,
// focus areas (Comparison Dialog.dc.html, loading).
const SKELETON_PARTS = [["60%"], ["50%"], ["100%", "95%", "80%"], ["90%", "75%"], ["85%", "60%"], ["80%", "70%"]];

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
  // On phone one card is shown at a time, chosen with the candidate buttons (S7-B12, S7-B20).
  const isPhone = useScreenLayout() === "mobile";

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
      {view.kind === "loading" && <ComparisonSkeleton cardCount={isPhone ? 1 : candidateIds.length} />}
      {view.kind === "error" && <ComparisonError onRetry={retry} />}
      {comparison?.status === "tooFewLeft" && <TooFewLeft onClose={close} />}
      {comparison?.status === "ready" && (
        <>
          <LoadedComparison
            comparison={comparison}
            isPhone={isPhone}
            evaluationHref={evaluationHref}
          />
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

type LoadedComparisonProps = {
  comparison: Comparison;
  isPhone: boolean;
  evaluationHref: (candidateId: string, evaluationId: string) => string;
};

// The cards in the one scroll area (S7-E6). On phone, the candidate buttons above it choose the
// one card shown, and a new choice starts that card at its top (S7-B20).
function LoadedComparison({ comparison, isPhone, evaluationHref }: LoadedComparisonProps) {
  const [chosenIndex, setChosenIndex] = useState(0);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { columns } = comparison;
  const shownColumns = isPhone ? columns.slice(chosenIndex, chosenIndex + 1) : columns;

  const choose = (index: number) => {
    setChosenIndex(index);
    if (scrollAreaRef.current) scrollAreaRef.current.scrollTop = 0;
  };

  return (
    <>
      {isPhone && columns.length > 1 && (
        <CandidateButtons columns={columns} chosenIndex={chosenIndex} onChoose={choose} />
      )}
      <div
        ref={scrollAreaRef}
        tabIndex={0}
        role="region"
        aria-label="Comparison"
        aria-describedby={CAPTION_ID}
        className={styles.scrollArea}
      >
        <p id={CAPTION_ID} className="visually-hidden">
          {comparisonCaption(columns.length, comparison.versionNumber)}
        </p>
        <ComparisonCards columns={shownColumns} allColumns={columns} evaluationHref={evaluationHref} />
      </div>
    </>
  );
}

type CandidateButtonsProps = {
  columns: ComparisonColumn[];
  chosenIndex: number;
  onChoose: (index: number) => void;
};

// The phone's candidate buttons: the pressed one is the card shown, at least 44px high, named as
// S7-B20 says (copy.ts).
function CandidateButtons({ columns, chosenIndex, onChoose }: CandidateButtonsProps) {
  const names = candidateButtonNames(columns);
  return (
    <div role="group" aria-label="Candidates" className={styles.candidateButtons}>
      {columns.map((column, index) => {
        const { first, emailName } = names[index];
        return (
          <button
            key={column.candidateId}
            type="button"
            aria-pressed={index === chosenIndex}
            // The flex gap is the only space between the two words, so the name is spelled out.
            aria-label={emailName === null ? undefined : `${first} ${emailName}`}
            onClick={() => onChoose(index)}
            className={styles.candidateButton}
          >
            <span aria-hidden="true" className={styles.buttonMonogram}>
              {initialsOf(column.name)}
            </span>
            {first}
            {emailName !== null && <span className={styles.buttonEmailName}>{emailName}</span>}
          </button>
        );
      })}
    </div>
  );
}

// Skeleton cards, one per selected candidate, one on phone (Comparison Dialog.dc.html, loading).
function ComparisonSkeleton({ cardCount }: { cardCount: number }) {
  return (
    <div aria-busy="true" className={styles.scrollArea}>
      <p role="status" className="visually-hidden">
        Loading comparison
      </p>
      <div aria-hidden="true" className={styles.cards} style={{ "--compare-columns": cardCount } as CSSProperties}>
        {Array.from({ length: cardCount }, (_, card) => (
          <SkeletonCard key={card} />
        ))}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className={styles.skeletonCard}>
      <div className={styles.skeletonHead}>
        <Skeleton width="var(--tl-control-h-md)" height="var(--tl-control-h-md)" />
        <span className={styles.skeletonLines}>
          <Skeleton width="70%" height="var(--tl-space-1_75)" />
          <Skeleton width="90%" height="var(--tl-space-1_25)" />
        </span>
      </div>
      <div className={styles.scoreRow}>
        <span className={styles.skeletonRing} />
        <Skeleton width="var(--tl-space-12)" height="var(--tl-space-3)" />
      </div>
      {SKELETON_PARTS.map((bars, part) => (
        <div key={part} className={styles.part}>
          <Skeleton width="40%" height="var(--tl-space-1_25)" />
          {bars.map((width, bar) => (
            <Skeleton key={bar} width={width} height="var(--tl-space-1_5)" />
          ))}
        </div>
      ))}
    </div>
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
