"use client";

import { ChevronRight, CircleAlert, Inbox, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback } from "react";
import { Button } from "@/components/Button";
import { FitLabel } from "@/components/FitLabel";
import { Skeleton } from "@/components/Skeleton";
import { formatDateTime } from "@/lib/dates";
import { useLoader } from "@/lib/useLoader";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { evaluationHref } from "../../addresses";
import { listCandidateEvaluations } from "../../api";
import { evaluationsText, versionTitle } from "../../labels";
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

// The "Evaluations" section of the candidate details page (S6-B11): every stored evaluation,
// newest first, with no pagination (at most MAX_EVALUATIONS_PER_CANDIDATE). Each row opens the
// evaluation page. Its loading and error states stay inside the section; the rest of the page
// keeps working (design frames S4, S5).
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
          <span className={styles.count}>{evaluationsText(evaluations.length)}</span>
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
          {evaluations.map((evaluation) => (
            <li key={evaluation.id} className={styles.item}>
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

// Date and time, score, fit label, version, and the Latest marker on the newest (S6-B11).
function EvaluationRow({ roleId, candidateId, evaluation }: EvaluationRowProps) {
  const isMobile = useScreenLayout() === "mobile";
  return (
    <Link href={evaluationHref(roleId, candidateId, evaluation.id)} className={styles.row}>
      <span className={styles.date}>{formatDateTime(evaluation.evaluatedAt)}</span>
      <span className={styles.data}>
        <span className={styles.score}>{evaluation.score}</span>
        <FitLabel fit={evaluation.fitLabel} />
        <span className={styles.version}>{versionTitle(evaluation.criteriaVersion)}</span>
      </span>
      <span className={styles.marker}>{evaluation.isLatest && <HistoryMarker kind="latest" isShort />}</span>
      {!isMobile && <ChevronRight aria-hidden="true" size={16} className={styles.chevron} />}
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

// Skeleton rows inside the section (design frame S4); announced once for screen readers.
function EvaluationsSkeleton() {
  return (
    <div className={styles.list}>
      <p role="status" className="visually-hidden">
        Loading evaluations
      </p>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <div key={index} aria-hidden="true" className={`${styles.item} ${styles.skeletonRow}`}>
          <Skeleton width="130px" height="14px" />
          <Skeleton width="160px" height="22px" />
          <Skeleton width="60px" height="12px" />
        </div>
      ))}
    </div>
  );
}
