"use client";

import { FileMinus, History, LoaderCircle, RefreshCw, TriangleAlert, WifiOff, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import {
  EvaluationCard,
  EvaluationCards,
  EvaluationGrid,
  FailedScoreCard,
  PendingScoreCard,
  PlaceholderCards,
} from "@/components/EvaluationCards";
import type { Evaluation } from "@/components/EvaluationResult";
import { ApiError, SessionExpiredError, UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import { MAX_EVALUATIONS_PER_CANDIDATE } from "@/lib/constants";
import { formatDate, formatTime } from "@/lib/dates";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { reEvaluate } from "../api";
import { failureText } from "../failureReasons";
import styles from "./EvaluationPanel.module.css";

export type LastFailure = {
  reason: string;
  failedAt: string;
};

export type EvaluationPanelProps = {
  roleId: string;
  candidateId: string;
  // The candidate's status is `processing`: a first evaluation or a re-evaluation runs.
  isProcessing: boolean;
  evaluation: Evaluation | null;
  isReEvaluationRunning: boolean;
  isLimitReached: boolean;
  lastFailure: LastFailure | null;
  // Reads the candidate again; resolves when the page shows the new answer.
  onRefresh: () => Promise<void>;
  // The candidate is gone (deleted in another tab, S4-E2): the page shows Not found.
  onCandidateMissing: () => void;
};

// Why starting a re-evaluation failed, shown inline with Retry (design frame E12).
type StartFailure = "connection" | "unexpected";

const RUNNING_REASON = "A re-evaluation is already running.";
const LIMIT_REASON = `This candidate has reached the limit of ${MAX_EVALUATIONS_PER_CANDIDATE} evaluations.`;
const REASON_ID = "re-evaluate-reason";

// The Evaluation tab of the candidate details page (Spec 5, S5-B16, UI states table), as the
// design's cards (docs/design/Candidate Details.dc.html, frames E1 to E11). The page owns the data
// and re-reads it while the candidate is processing; this panel shows it and starts
// re-evaluations (S5-B11 to S5-B14). The tab panel names it, so it has no heading of its own.
export function EvaluationPanel(props: EvaluationPanelProps) {
  const { evaluation, isProcessing, isReEvaluationRunning, isLimitReached, lastFailure } = props;
  const isRunning = isProcessing || isReEvaluationRunning;
  const start = useReEvaluateStart(props);
  const startError = start.failure && !start.isStarting ? <StartError failure={start.failure} onRetry={start.press} /> : null;

  return (
    <div data-testid="evaluation-panel" aria-busy={isRunning} className={styles.panel}>
      <p aria-live="polite" className="visually-hidden">
        {start.announcement}
      </p>
      {evaluation !== null && (
        <EvaluationCards
          evaluation={evaluation}
          meta={`Evaluated ${formatDate(evaluation.evaluatedAt)} at ${formatTime(evaluation.evaluatedAt)} · Criteria version ${evaluation.criteriaVersion}`}
          notes={
            <Notes evaluation={evaluation} isRunning={isRunning} lastFailure={isRunning ? null : lastFailure} startError={startError} />
          }
          action={
            <ReEvaluateAction
              isStarting={start.isStarting}
              isRunning={isRunning}
              isLimitReached={isLimitReached}
              onPress={start.press}
            />
          }
        />
      )}
      {evaluation === null && isRunning && (
        <EvaluationGrid>
          <PendingScoreCard />
          <PlaceholderCards />
        </EvaluationGrid>
      )}
      {evaluation === null && !isRunning && (
        <FailedWithoutResult
          reason={lastFailure?.reason ?? null}
          isStarting={start.isStarting}
          startError={startError}
          onPress={start.press}
        />
      )}
    </div>
  );
}

// Starting a re-evaluation (S5-B11). One request however often it is pressed (S5-AC17). After
// the 202 the page reads the candidate again, so the panel turns to "Evaluating…" or
// "Re-evaluation in progress" (design frames E11, E1, E4). A "running" or "limit" answer means
// the page is out of date: it is read again and shows the disabled button with its reason.
function useReEvaluateStart({ roleId, candidateId, evaluation, lastFailure, onRefresh, onCandidateMissing }: EvaluationPanelProps) {
  const [isStarting, setIsStarting] = useState(false);
  const [failure, setFailure] = useState<StartFailure | null>(null);
  const [announcement, announce] = usePoliteAnnouncement();
  const isSendingRef = useRef(false);
  const hasResult = evaluation !== null;

  useAnnounceNewResult(evaluation?.evaluatedAt ?? null, announce);
  useAnnounceNewFailure(lastFailure, hasResult, announce);

  async function send() {
    isSendingRef.current = true;
    setIsStarting(true);
    setFailure(null);
    announce("Starting re-evaluation.");
    try {
      await reEvaluate(roleId, candidateId);
      await onRefresh();
      announce(hasResult ? "Re-evaluation in progress." : "Evaluating.");
    } catch (error) {
      await handleStartError(error);
    } finally {
      isSendingRef.current = false;
      setIsStarting(false);
    }
  }

  async function handleStartError(error: unknown) {
    if (error instanceof SessionExpiredError) return;
    if (error instanceof ApiError && error.kind === "not_found") {
      onCandidateMissing();
      return;
    }
    if (error instanceof ApiError && (error.code === "evaluation_running" || error.code === "evaluation_limit_reached")) {
      await onRefresh();
      return;
    }
    setFailure(error instanceof ApiError && error.kind === "network" ? "connection" : "unexpected");
  }

  function press() {
    if (isSendingRef.current) return;
    void send();
  }

  return { isStarting, failure, announcement, press };
}

// "Evaluation updated." when a newer evaluation arrives while the page is open (design copy).
function useAnnounceNewResult(evaluatedAt: string | null, announce: (text: string) => void) {
  const shownRef = useRef(evaluatedAt);
  useEffect(() => {
    if (evaluatedAt !== null && evaluatedAt !== shownRef.current) announce("Evaluation updated.");
    shownRef.current = evaluatedAt;
  }, [evaluatedAt, announce]);
}

// A failure that arrives while the page is open is said once, politely (CR-2). The failure card
// and note carry no alert role, so a failure that was already there when the page or the tab
// opened is read in place with the rest of the panel, not announced.
function useAnnounceNewFailure(lastFailure: LastFailure | null, hasResult: boolean, announce: (text: string) => void) {
  const failedAt = lastFailure?.failedAt ?? null;
  const reason = lastFailure?.reason ?? null;
  const shownRef = useRef(failedAt);
  useEffect(() => {
    if (failedAt !== null && failedAt !== shownRef.current) {
      const title = failureText(reason).title;
      announce(hasResult ? `Re-evaluation failed: ${title}.` : `Evaluation failed: ${title}.`);
    }
    shownRef.current = failedAt;
  }, [failedAt, reason, hasResult, announce]);
}

type ReEvaluateActionProps = {
  isStarting: boolean;
  isRunning: boolean;
  isLimitReached: boolean;
  onPress: () => void;
};

// Re-evaluate at the top right of the summary card, secondary. Unavailable while a run is going
// or at the limit, with the reason beside it (under it on mobile) (S5-B13, S5-B14). It stays
// focusable, so the reason is heard.
function ReEvaluateAction({ isStarting, isRunning, isLimitReached, onPress }: ReEvaluateActionProps) {
  const reason = isStarting ? null : isRunning ? RUNNING_REASON : isLimitReached ? LIMIT_REASON : null;
  return (
    <div className={styles.action}>
      <Button
        variant="secondary"
        icon={RefreshCw}
        onClick={onPress}
        isBusy={isStarting}
        unavailableReasonId={reason ? REASON_ID : undefined}
        isSmall
        hasTabletTouchTarget
      >
        {isStarting ? "Starting…" : "Re-evaluate"}
      </Button>
      {reason && (
        <span id={REASON_ID} className={styles.reason}>
          {reason}
        </span>
      )}
    </div>
  );
}

function StartError({ failure, onRetry }: { failure: StartFailure; onRetry: () => void }) {
  return (
    <div role="alert" className={styles.inlineError}>
      <WifiOff aria-hidden="true" size={16} className={styles.inlineErrorIcon} />
      <span className={styles.inlineErrorText}>
        {failure === "connection"
          ? "The re-evaluation couldn’t be started because the connection failed."
          : UNEXPECTED_ERROR_MESSAGE}
      </span>
      <button type="button" onClick={onRetry} className={styles.retryLink}>
        Retry
      </button>
    </div>
  );
}

type NotesProps = {
  evaluation: Evaluation;
  isRunning: boolean;
  // Null while a run is going: the failure note is hidden then (S5-B12).
  lastFailure: LastFailure | null;
  // Starting a re-evaluation failed (design "requestFailed"): shown under the notes.
  startError: ReactNode;
};

// Notes in the summary card, above its text, in the design's order (frames E3, E7 to E9).
function Notes({ evaluation, isRunning, lastFailure, startError }: NotesProps) {
  const failure = lastFailure ? failureText(lastFailure.reason) : null;
  if (!isRunning && !lastFailure && !evaluation.criteriaOutdated && !evaluation.textTruncated && !startError) return null;
  return (
    <>
      {isRunning && (
        <Note role="status" tone="progress" icon={LoaderCircle} isSpinning>
          Re-evaluation in progress
        </Note>
      )}
      {lastFailure && failure && (
        <Note tone="error" icon={TriangleAlert}>
          Re-evaluation failed: {failure.title} · {formatDate(lastFailure.failedAt)} at {formatTime(lastFailure.failedAt)}.
          The previous result is shown below.
        </Note>
      )}
      {evaluation.criteriaOutdated && (
        <Note tone="quiet" icon={History}>
          Based on an older version of the criteria
        </Note>
      )}
      {evaluation.textTruncated && (
        <Note tone="quiet" icon={FileMinus}>
          Only part of this CV was assessed because it is very long.
        </Note>
      )}
      {startError}
    </>
  );
}

type NoteProps = {
  role?: "status";
  tone: "quiet" | "progress" | "error";
  icon: LucideIcon;
  isSpinning?: boolean;
  children: ReactNode;
};

function Note({ role, tone, icon: Icon, isSpinning = false, children }: NoteProps) {
  return (
    <div role={role} className={`${styles.note} ${styles[tone]}`}>
      <span className={styles.noteIconBox}>
        <Icon aria-hidden="true" size={16} className={isSpinning ? "tl-spin" : undefined} />
      </span>
      <span>{children}</span>
    </div>
  );
}

type FailedProps = {
  reason: string | null;
  isStarting: boolean;
  startError: ReactNode;
  onPress: () => void;
};

// "Failed (no result)": no score, the reason under the ring and in "What happened", with a
// primary Re-evaluate (S5-E14, design frames E4 and E5).
function FailedWithoutResult({ reason, isStarting, startError, onPress }: FailedProps) {
  const text = failureText(reason);
  return (
    <EvaluationGrid>
      <FailedScoreCard reasonTitle={text.title} />
      <EvaluationCard area="reason" order={1} label="What happened" className={styles.whatHappened}>
        <h2 className={styles.whatHappenedTitle}>What happened</h2>
        <p className={styles.failedExplanation}>{text.explanation}</p>
        {startError}
        <span className={styles.failedAction}>
          <Button variant="primary" icon={RefreshCw} onClick={onPress} isBusy={isStarting} hasTabletTouchTarget>
            {isStarting ? "Starting…" : "Re-evaluate"}
          </Button>
        </span>
      </EvaluationCard>
    </EvaluationGrid>
  );
}
