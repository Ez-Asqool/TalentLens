"use client";

import { ChevronRight, CircleAlert, Inbox, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback } from "react";
import { Button } from "@/components/Button";
import { FIT_WORDS, FitLabel } from "@/components/FitLabel";
import { formatDateTime } from "@/lib/dates";
import { useLoader } from "@/lib/useLoader";
import { evaluationHref } from "../../addresses";
import { listCandidateEvaluations } from "../../api";
import { evaluationsText } from "../../labels";
import type { CandidateEvaluationSummary } from "../../types";
import { HistoryMarker } from "../HistoryMarker";
import styles from "./CandidateEvaluations.module.css";

type CandidateEvaluationsProps = {
  roleId: string;
  candidateId: string;
  // The time of the latest evaluation the details page shows. When it changes (a re-evaluation
  // finished, or the first evaluation arrived), the section reads the list again.
  latestEvaluatedAt: string | null;
};

const HEADING_ID = "candidate-evaluations-heading";
const SKELETON_ROWS = 3;

// The Evaluations tab of the candidate details page (S6-B11, docs/design/Candidate Details.dc.html
// frames V1 to V5): every stored evaluation, newest first, with no pagination (at most
// MAX_EVALUATIONS_PER_CANDIDATE), as one card of timeline rows. Each row opens the evaluation page.
// Its loading and error states stay inside the card; the rest of the page keeps working. Only the
// details page uses this component; no History page imports it.
export function CandidateEvaluations({ roleId, candidateId, latestEvaluatedAt }: CandidateEvaluationsProps) {
  const load = useCallback(
    () => listCandidateEvaluations(roleId, candidateId),
    // The latest time is not used by the request: a new value only asks for a fresh read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roleId, candidateId, latestEvaluatedAt],
  );
  const { state, retry } = useLoader(load);
  const evaluations = state.kind === "loaded" ? state.data : null;

  return (
    <section aria-labelledby={HEADING_ID} aria-busy={state.kind === "loading"} className={styles.section}>
      <div className={styles.head}>
        <h2 id={HEADING_ID} className={styles.title}>
          Evaluations
        </h2>
        {evaluations !== null && evaluations.length > 0 && (
          <span className={styles.count}>
            <span>{evaluationsText(evaluations.length)}</span> · newest first
          </span>
        )}
      </div>
      {state.kind === "loading" && <EvaluationsSkeleton />}
      {/* A candidate gone meanwhile is shown as Not found by the page's own read. */}
      {(state.kind === "error" || state.kind === "notFound") && <EvaluationsLoadError onRetry={retry} />}
      {evaluations !== null && evaluations.length === 0 && (
        <p className={styles.empty}>
          <Inbox aria-hidden="true" size={16} />
          No evaluations yet
        </p>
      )}
      {evaluations !== null && evaluations.length > 0 && (
        <ol className={styles.list}>
          {evaluations.map((evaluation, index) => (
            <li key={evaluation.id} className={styles.item}>
              {index < evaluations.length - 1 && <span aria-hidden="true" className={styles.connector} />}
              <EvaluationRow roleId={roleId} candidateId={candidateId} evaluation={evaluation} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

type EvaluationRowProps = {
  roleId: string;
  candidateId: string;
  evaluation: CandidateEvaluationSummary;
};

// A dot, the date and time, and the Latest marker on the newest; the score, the fit label, and
// "Criteria version N" in fixed columns; a chevron (S6-B11). The link reads as one sentence
// (design).
function EvaluationRow({ roleId, candidateId, evaluation }: EvaluationRowProps) {
  const dateTime = formatDateTime(evaluation.evaluatedAt);
  const version = `Criteria version ${evaluation.criteriaVersion}`;
  const name = `${dateTime}${evaluation.isLatest ? ", Latest" : ""}, score ${evaluation.score}, ${FIT_WORDS[evaluation.fitLabel]}, ${version}`;
  return (
    <Link href={evaluationHref(roleId, candidateId, evaluation.id)} aria-label={name} className={styles.row}>
      <span className={styles.rowBody}>
        <span className={styles.when}>
          <span aria-hidden="true" className={`${styles.dot} ${evaluation.isLatest ? styles.latestDot : ""}`} />
          <span className={styles.date}>{dateTime}</span>
          {evaluation.isLatest && <HistoryMarker kind="latest" isShort />}
        </span>
        <span className={styles.data}>
          <span className={styles.score}>{evaluation.score}</span>
          <FitLabel fit={evaluation.fitLabel} />
          <span className={styles.version}>{version}</span>
        </span>
      </span>
      <ChevronRight aria-hidden="true" size={18} className={styles.chevron} />
    </Link>
  );
}

function EvaluationsLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className={styles.error}>
      <span className={styles.errorText}>
        <CircleAlert aria-hidden="true" size={16} />
        Evaluations couldn’t be loaded.
      </span>
      <span className={styles.retry}>
        <Button variant="secondary" icon={RefreshCw} onClick={onRetry} isSmall hasTabletTouchTarget>
          Retry
        </Button>
      </span>
    </div>
  );
}

// Skeleton rows inside the card (design frame V2); announced once for screen readers.
function EvaluationsSkeleton() {
  return (
    <div className={styles.list}>
      <p role="status" className="visually-hidden">
        Loading evaluations
      </p>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <span key={index} aria-hidden="true" className={`tl-skeleton ${styles.skeletonRow}`} />
      ))}
    </div>
  );
}
