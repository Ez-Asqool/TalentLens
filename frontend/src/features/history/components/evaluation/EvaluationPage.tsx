"use client";

import { FileMinus, History, ListChecks, RefreshCw, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { EvaluationResult } from "@/components/EvaluationResult";
import { CandidateNotFound } from "@/components/NotFoundStates";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { useLoader } from "@/lib/useLoader";
import { candidateHref, versionHref } from "../../addresses";
import { getEvaluation } from "../../api";
import { dateAtTime } from "../../labels";
import type { EvaluationDetail } from "../../types";
import { useRetryAnnouncement } from "../../useRetryAnnouncement";
import { HistoryHeader } from "../HistoryHeader";
import { HistoryMarker } from "../HistoryMarker";
import shell from "../History.module.css";
import styles from "./EvaluationPage.module.css";
import { useHideShellPlace } from "@/components/ShellContext";

type EvaluationPageProps = {
  roleId: string;
  candidateId: string;
  evaluationId: string;
};

// One stored evaluation, read only (screen 11, S6-B12, S6-B13): the full result as on the details
// page, its date, the criteria version it used, and whether it is the candidate's latest. No
// Re-evaluate or any other action (S6-B14). Missing or someone else's: the Candidate not found
// page, unchanged (S6-B15).
export function EvaluationPage({ roleId, candidateId, evaluationId }: EvaluationPageProps) {
  const load = useCallback(() => getEvaluation(roleId, candidateId, evaluationId), [roleId, candidateId, evaluationId]);
  const loader = useLoader(load);
  const { announcement, retry } = useRetryAnnouncement(loader.state, "Evaluation loaded.", loader.retry);
  const { state } = loader;

  return (
    <div className={shell.page}>
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      {state.kind === "loading" && <EvaluationSkeleton />}
      {state.kind === "error" && <EvaluationLoadError onRetry={retry} />}
      {state.kind === "notFound" && <CandidateNotFound listHref={`/roles/${roleId}/candidates`} />}
      {state.kind === "loaded" && <LoadedEvaluation roleId={roleId} evaluation={state.data} />}
    </div>
  );
}

function LoadedEvaluation({ roleId, evaluation }: { roleId: string; evaluation: EvaluationDetail }) {
  const toCandidate = candidateHref(roleId, evaluation.candidateId);
  return (
    <div className={`tl-enter ${shell.stack}`}>
      <HistoryHeader
        overline="Evaluation"
        back={{ label: "Back to candidate", href: toCandidate }}
        title={
          <h1 className={shell.title}>
            <Link href={toCandidate} className={styles.nameLink}>
              {evaluation.candidateName}
            </Link>
          </h1>
        }
      >
        <span className={shell.meta}>Evaluated {dateAtTime(evaluation.evaluatedAt)}</span>
        <div className={styles.metaLine}>
          <Link href={versionHref(roleId, evaluation.criteriaVersion)} className={styles.versionLink}>
            <ListChecks aria-hidden="true" size={16} />
            Criteria version {evaluation.criteriaVersion}
          </Link>
          <span aria-hidden="true" className={styles.divider} />
          <HistoryMarker kind={evaluation.isLatest ? "latest" : "notLatest"} />
        </div>
      </HistoryHeader>
      <div className={styles.grid}>
        <section aria-label="Evaluation result" className={styles.result}>
          <div className={styles.body}>
            <Notes evaluation={evaluation} />
            <EvaluationResult evaluation={evaluation} />
          </div>
          <div className={styles.notice}>
            <Sparkles aria-hidden="true" size={16} className={styles.accentIcon} />
            AI-generated assessment. The decision is yours.
          </div>
        </section>
      </div>
    </div>
  );
}

// Quiet notes above the result, older criteria first (design frame P2, S6-B13, S5-B10).
function Notes({ evaluation }: { evaluation: EvaluationDetail }) {
  if (!evaluation.criteriaOutdated && !evaluation.textTruncated) return null;
  return (
    <div className={shell.notes}>
      {evaluation.criteriaOutdated && <Note icon={History}>Based on an older version of the criteria</Note>}
      {evaluation.textTruncated && <Note icon={FileMinus}>Only part of this CV was assessed because it is very long.</Note>}
    </div>
  );
}

function Note({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className={shell.note}>
      <span className={shell.noteIconBox}>
        <Icon aria-hidden="true" size={16} />
      </span>
      <span>{children}</span>
    </div>
  );
}

function EvaluationLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="Evaluation couldn’t be loaded"
      description="The connection was interrupted before the evaluation arrived. Nothing has been lost."
      isAlert
      isPageHeading
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </StateBlock>
  );
}

// "Loading": the header and the result card (design frame P3); announced once.
function EvaluationSkeleton() {
  return (
    <div className={shell.stack}>
      <p role="status" className="visually-hidden">
        Loading evaluation
      </p>
      <div aria-hidden="true" className={shell.skeletonHeader}>
        <Skeleton width="90px" height="11px" />
        <Skeleton width="min(240px, 100%)" height="40px" />
        <Skeleton width="200px" height="14px" />
        <Skeleton width="min(300px, 100%)" height="20px" />
      </div>
      <div aria-hidden="true" className={styles.grid}>
        <div className={`${styles.result} ${styles.skeletonBody}`}>
          <Skeleton width="14%" height="12px" />
          <Skeleton width="12%" height="40px" />
          <Skeleton width="100%" height="8px" />
          <Skeleton width="20%" height="12px" />
          <Skeleton width="100%" height="12px" />
          <Skeleton width="92%" height="12px" />
          <Skeleton width="70%" height="12px" />
        </div>
      </div>
    </div>
  );
}
