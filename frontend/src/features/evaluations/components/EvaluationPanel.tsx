"use client";

import {
  FileMinus,
  History,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { EvaluationResult, type Evaluation } from "@/components/EvaluationResult";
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
const LIMIT_REASON = `This candidate has reached the limit of ${MAX_EVALUATIONS_PER_CANDIDATE} evaluations. Delete the candidate to start over.`;
const REASON_ID = "re-evaluate-reason";
const HEADING_ID = "evaluation-heading";

// The evaluation area of the candidate details page (Spec 5, S5-B16, UI states table, design
// frames E1 to E12). The page owns the data and re-reads it while the candidate is processing;
// this panel shows it and starts re-evaluations (S5-B11 to S5-B14).
export function EvaluationPanel(props: EvaluationPanelProps) {
  const { evaluation, isProcessing, isReEvaluationRunning, isLimitReached, lastFailure } = props;
  const isRunning = isProcessing || isReEvaluationRunning;
  const start = useReEvaluateStart(props);
  const hasResult = evaluation !== null;

  return (
    <section aria-labelledby={HEADING_ID} aria-busy={isRunning} className={styles.panel}>
      <p aria-live="polite" className="visually-hidden">
        {start.announcement}
      </p>
      <div className={styles.head}>
        <h2 id={HEADING_ID} className={styles.title}>
          Evaluation
        </h2>
        {hasResult && (
          <HeaderButton isStarting={start.isStarting} isRunning={isRunning} isLimitReached={isLimitReached} onPress={start.press} />
        )}
      </div>

      <div className={styles.body}>
        {start.failure && !start.isStarting && <StartError failure={start.failure} onRetry={start.press} />}
        {hasResult && (
          <Notes evaluation={evaluation} isRunning={isRunning} lastFailure={isRunning ? null : lastFailure} />
        )}
        {!hasResult && isRunning && <Evaluating />}
        {!hasResult && !isRunning && (
          <FailedWithoutResult reason={lastFailure?.reason ?? null} isStarting={start.isStarting} onPress={start.press} />
        )}
        {hasResult && <EvaluationResult evaluation={evaluation} />}
      </div>

      <div className={styles.foot}>
        {hasResult && (
          <span className={styles.meta}>
            Evaluated {formatDate(evaluation.evaluatedAt)} at {formatTime(evaluation.evaluatedAt)} · Criteria version{" "}
            {evaluation.criteriaVersion}
          </span>
        )}
        <span className={styles.notice}>
          <Sparkles aria-hidden="true" size={16} className={styles.accentIcon} />
          AI-generated assessment. The decision is yours.
        </span>
      </div>
    </section>
  );
}

// Starting a re-evaluation (S5-B11). One request however often it is pressed (S5-AC17). After
// the 202 the page reads the candidate again, so the panel turns to "Evaluating…" or
// "Re-evaluation in progress" (design frames E11, E1, E4). A "running" or "limit" answer means
// the page is out of date: it is read again and shows the disabled button with its reason.
function useReEvaluateStart({ roleId, candidateId, evaluation, onRefresh, onCandidateMissing }: EvaluationPanelProps) {
  const [isStarting, setIsStarting] = useState(false);
  const [failure, setFailure] = useState<StartFailure | null>(null);
  const [announcement, announce] = usePoliteAnnouncement();
  const isSendingRef = useRef(false);
  const hasResult = evaluation !== null;

  useAnnounceNewResult(evaluation?.evaluatedAt ?? null, announce);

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

type HeaderButtonProps = {
  isStarting: boolean;
  isRunning: boolean;
  isLimitReached: boolean;
  onPress: () => void;
};

// Re-evaluate in the panel header, secondary. Unavailable while a run is going or at the limit,
// with the reason under it (S5-B13, S5-B14). It stays focusable, so the reason is heard.
function HeaderButton({ isStarting, isRunning, isLimitReached, onPress }: HeaderButtonProps) {
  const reason = isStarting ? null : isRunning ? RUNNING_REASON : isLimitReached ? LIMIT_REASON : null;
  return (
    <div className={styles.headAction}>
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
};

// Quiet notes above the result, in the design's order (frames E4, E6, E8 to E10).
function Notes({ evaluation, isRunning, lastFailure }: NotesProps) {
  const failure = lastFailure ? failureText(lastFailure.reason) : null;
  if (!isRunning && !lastFailure && !evaluation.criteriaOutdated && !evaluation.textTruncated) return null;
  return (
    <div className={styles.notes}>
      {isRunning && (
        <Note role="status" tone="progress" icon={LoaderCircle} isSpinning>
          Re-evaluation in progress
        </Note>
      )}
      {lastFailure && failure && (
        <Note role="alert" tone="error" icon={TriangleAlert}>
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
    </div>
  );
}

type NoteProps = {
  role?: "status" | "alert";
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

// "Processing (first evaluation)": no result yet and no Re-evaluate (design frame E1).
function Evaluating() {
  return (
    <div role="status" className={styles.evaluating}>
      <span className={styles.evaluatingTitle}>
        <span aria-hidden="true" className={styles.pulseDot} />
        Evaluating…
      </span>
      <div role="progressbar" aria-label="Evaluating" className={styles.track}>
        <span className={styles.segment} />
      </div>
      <span className={styles.evaluatingHelp}>The result appears here automatically.</span>
    </div>
  );
}

type FailedProps = {
  reason: string | null;
  isStarting: boolean;
  onPress: () => void;
};

// "Failed (no result)": the reason and a primary Re-evaluate (S5-E14, design frame E5).
function FailedWithoutResult({ reason, isStarting, onPress }: FailedProps) {
  const text = failureText(reason);
  return (
    <div role="alert" className={styles.failed}>
      <span className={styles.failedIcon}>
        <TriangleAlert aria-hidden="true" size={24} />
      </span>
      <div className={styles.failedText}>
        <span className={styles.failedOverline}>Evaluation failed</span>
        <h3 className={styles.failedTitle}>{text.title}</h3>
        <p className={styles.failedExplanation}>{text.explanation}</p>
        <span className={styles.failedAction}>
          <Button variant="primary" icon={RefreshCw} onClick={onPress} isBusy={isStarting} isSmall hasTabletTouchTarget>
            {isStarting ? "Starting…" : "Re-evaluate"}
          </Button>
        </span>
      </div>
    </div>
  );
}
