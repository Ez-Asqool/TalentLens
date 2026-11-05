"use client";

import { ArrowLeft, FileMinus, History, ListChecks, RefreshCw, SearchX, TriangleAlert, User, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { EvaluationCards } from "@/components/EvaluationCards";
import { LoadingTitle, PageHeader } from "@/components/PageHeader";
import { useHideShellPlace } from "@/components/ShellContext";
import { Skeleton } from "@/components/Skeleton";
import { formatDate } from "@/lib/dates";
import { useLoader } from "@/lib/useLoader";
import { candidateHref, versionHref } from "../../addresses";
import { getEvaluation } from "../../api";
import type { EvaluationDetail } from "../../types";
import { useRetryAnnouncement } from "../../useRetryAnnouncement";
import { HistoryMarker } from "../HistoryMarker";
import styles from "./EvaluationPage.module.css";

type EvaluationPageProps = {
  roleId: string;
  candidateId: string;
  evaluationId: string;
};

const BACK_LABEL = "Back to evaluations";

// The candidate details page on its Evaluations tab (S6-B19, D-63).
function evaluationsTabHref(roleId: string, candidateId: string): string {
  return `${candidateHref(roleId, candidateId)}?tab=evaluations`;
}

// One stored evaluation, read only (screen 11, S6-B12, S6-B13), as Candidate Details in past
// mode (docs/design/Evaluation Page.dc.html): no tabs, the evaluation cards, and no Re-evaluate,
// Download, or Delete (S6-B14). It has only four states: loading, loaded, error, and not found.
export function EvaluationPage({ roleId, candidateId, evaluationId }: EvaluationPageProps) {
  const load = useCallback(() => getEvaluation(roleId, candidateId, evaluationId), [roleId, candidateId, evaluationId]);
  const loader = useLoader(load);
  const { announcement, retry } = useRetryAnnouncement(loader.state, "Evaluation loaded.", loader.retry);
  const { state } = loader;
  const backHref = evaluationsTabHref(roleId, candidateId);

  return (
    <div className={styles.page}>
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      {state.kind === "loading" && <EvaluationSkeleton />}
      {state.kind === "error" && <EvaluationLoadError onRetry={retry} />}
      {state.kind === "notFound" && <EvaluationNotFound backHref={backHref} />}
      {state.kind === "loaded" && <LoadedEvaluation roleId={roleId} evaluation={state.data} backHref={backHref} />}
    </div>
  );
}

type LoadedEvaluationProps = {
  roleId: string;
  evaluation: EvaluationDetail;
  backHref: string;
};

function LoadedEvaluation({ roleId, evaluation, backHref }: LoadedEvaluationProps) {
  return (
    <div className={styles.loaded}>
      <EvaluationHeader roleId={roleId} evaluation={evaluation} backHref={backHref} />
      <section aria-label="Evaluation result">
        <EvaluationCards
          evaluation={evaluation}
          meta={`Evaluated by criteria version ${evaluation.criteriaVersion}, ${formatDate(evaluation.evaluatedAt)}`}
          notes={<Notes evaluation={evaluation} />}
        />
      </section>
    </div>
  );
}

// The first letters of the first and last words of the name; empty when the name has no letter.
// A copy of the Candidate details header's helper (a feature never imports another feature).
function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => /\p{L}/u.exec(word)?.[0] ?? "")
    .filter((letter) => letter !== "");
  if (letters.length === 0) return "";
  return (letters.length > 1 ? letters[0] + letters[letters.length - 1] : letters[0]).toUpperCase();
}

// "Back to evaluations" (S6-B19, UI-B6), then the initials tile beside the Page Header: the
// context "Evaluation", the candidate's name as the h1 and a link to the candidate (S6-B12), and
// under it the latest marker (S6-B13) and the link to the criteria version (S6-B12).
function EvaluationHeader({ roleId, evaluation, backHref }: LoadedEvaluationProps) {
  const initials = initialsOf(evaluation.candidateName);
  return (
    <div className={styles.header}>
      <Link href={backHref} className={styles.backLink}>
        <ArrowLeft aria-hidden="true" size={16} />
        {BACK_LABEL}
      </Link>
      <div className={styles.identity}>
        <span aria-hidden="true" className={styles.initialsTile}>
          {initials || <User size={24} />}
        </span>
        <PageHeader
          title={evaluation.candidateName}
          titleHref={candidateHref(roleId, evaluation.candidateId)}
          context="Evaluation"
          meta={
            <>
              <HistoryMarker kind={evaluation.isLatest ? "latest" : "notLatest"} />
              <span aria-hidden="true" className={styles.divider} />
              <Link href={versionHref(roleId, evaluation.criteriaVersion)} className={styles.versionLink}>
                <ListChecks aria-hidden="true" size={16} />
                Criteria version {evaluation.criteriaVersion}
              </Link>
            </>
          }
        />
      </div>
    </div>
  );
}

// Quiet notes in the summary card, older criteria first (S6-B13, S5-B10, design notes order).
function Notes({ evaluation }: { evaluation: EvaluationDetail }) {
  if (!evaluation.criteriaOutdated && !evaluation.textTruncated) return null;
  return (
    <>
      {evaluation.criteriaOutdated && <Note icon={History}>Based on an older version of the criteria</Note>}
      {evaluation.textTruncated && <Note icon={FileMinus}>Only part of this CV was assessed because it is very long.</Note>}
    </>
  );
}

// A copy of the evaluation panel's quiet note (Day 22 cleanup list).
function Note({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className={styles.note}>
      <span className={styles.noteIconBox}>
        <Icon aria-hidden="true" size={16} />
      </span>
      <span>{children}</span>
    </div>
  );
}

type StateCardProps = {
  icon: LucideIcon;
  tone: "error" | "muted";
  title: string;
  description: string;
  isAlert?: boolean;
  children: ReactNode;
};

// The design's state card, with its title as the page's one h1 (UI-B10). A local copy of the
// Candidate details state card; the shared StateBlock and NotFoundStates are unchanged.
function StateCard({ icon: Icon, tone, title, description, isAlert = false, children }: StateCardProps) {
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.stateCard}`}>
      <span className={`${styles.stateTile} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={22} />
      </span>
      <h1 className={styles.statePageTitle}>{title}</h1>
      <p className={styles.stateDescription}>{description}</p>
      <div className={styles.stateAction}>{children}</div>
    </section>
  );
}

// The error page marks nothing in the sidebar (UI-B5).
function EvaluationLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateCard
      icon={TriangleAlert}
      tone="error"
      title="Evaluation couldn’t be loaded"
      description="The connection was interrupted before the evaluation arrived. Nothing has been lost."
      isAlert
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </StateCard>
  );
}

// A missing evaluation and someone else's look the same (S6-B15, S6-B20, S6-E8).
function EvaluationNotFound({ backHref }: { backHref: string }) {
  useHideShellPlace();
  return (
    <StateCard
      icon={SearchX}
      tone="muted"
      title="Evaluation not found"
      description="This evaluation doesn’t exist, or you don’t have access to it."
    >
      <Button variant="primary" icon={ArrowLeft} href={backHref} hasTabletTouchTarget>
        {BACK_LABEL}
      </Button>
    </StateCard>
  );
}

// "Loading": the hidden busy h1 beside the skeleton of the tile and name and a card with the ring
// and lines. The design's tab-row bar is left out: this page has no tabs.
function EvaluationSkeleton() {
  return (
    <div className={styles.loaded}>
      <LoadingTitle>Loading evaluation</LoadingTitle>
      <div aria-hidden="true" className={styles.skeletonHead}>
        <span className={styles.skeletonTile} />
        <span className={styles.skeletonLines}>
          <Skeleton width="min(calc(var(--tl-space-12) * 2 + var(--tl-space-3) + var(--tl-space-0_5)), 100%)" height="var(--tl-space-3_5)" />
          <Skeleton width="min(calc(var(--tl-space-12) * 3 + var(--tl-space-1_5)), 100%)" height="var(--tl-space-1_75)" />
        </span>
      </div>
      <div aria-hidden="true" className={styles.skeletonCard}>
        <span className={styles.skeletonRing} />
        <span className={styles.skeletonCardLines}>
          <Skeleton width="30%" height="var(--tl-label-h-sm)" />
          <Skeleton width="70%" height="var(--tl-space-1_5)" />
          <Skeleton width="96%" height="var(--tl-space-1_5)" />
          <Skeleton width="90%" height="var(--tl-space-1_5)" />
          <Skeleton width="60%" height="var(--tl-space-1_5)" />
          <Skeleton width="48%" height="var(--tl-space-8)" />
        </span>
      </div>
    </div>
  );
}
