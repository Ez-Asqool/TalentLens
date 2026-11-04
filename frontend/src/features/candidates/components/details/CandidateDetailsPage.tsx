"use client";

import { CircleAlert } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { CandidateNotFound } from "@/components/NotFoundStates";
import { useShellRefresh } from "@/components/ShellContext";
import { useShowToast } from "@/components/ToastStack";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { useLoader } from "@/lib/useLoader";
import { deleteCandidate, getCandidate } from "../../api";
import { listQueryToSearch, parseListQuery } from "@/lib/listQuery";
import type { CandidateDetail } from "../../types";
import { useCandidateRefresh } from "../../useCandidateRefresh";
import { useCvFile, type CvActionFailure } from "../../useCvFile";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { CandidateInfoCard } from "./CandidateInfoCard";
import { CvViewer } from "./CvViewer";
import { DeleteCandidateDialog } from "./DeleteCandidateDialog";
import { DetailsHeader } from "./DetailsHeader";
import { CandidateLoadError, DetailsSkeleton } from "./DetailsStates";
import { MobileFileCard } from "./MobileFileCard";
import styles from "./CandidateDetails.module.css";

// What the evaluation area needs from the page (Spec 5): the page owns the candidate and its
// refresh; the area is given by the route, because a feature does not import another feature
// (architecture.md section 10).
export type EvaluationAreaContext = {
  candidate: CandidateDetail;
  // Reads the candidate again now; resolves when the page shows the answer.
  refresh: () => Promise<void>;
  // The candidate is gone: the page shows Not found.
  markCandidateMissing: () => void;
};

type DetailsPageProps = {
  roleId: string;
  candidateId: string;
  renderEvaluation: (context: EvaluationAreaContext) => ReactNode;
  // The list of all the candidate's evaluations (Spec 6), also given by the route.
  renderEvaluations: (candidate: CandidateDetail) => ReactNode;
};

// The candidate details page (screen 10, Spec 4). Its address carries the list's filters, sort,
// and page, so "Back to candidates" and the page after a delete keep them (owner decision C).
export function CandidateDetailsPage({ roleId, candidateId, renderEvaluation, renderEvaluations }: DetailsPageProps) {
  const searchParams = useSearchParams();
  const listSearch = listQueryToSearch(parseListQuery(new URLSearchParams(searchParams.toString())).query);
  const listHref = `/roles/${roleId}/candidates${listSearch ? `?${listSearch}` : ""}`;
  const loadCandidate = useCallback(() => getCandidate(roleId, candidateId), [roleId, candidateId]);
  const { state, retry, replaceData, markNotFound } = useLoader(loadCandidate);
  const refresh = useCandidateRefresh(loadCandidate, state.kind === "loaded" ? state.data : null, replaceData, markNotFound);

  return (
    <div className={styles.page}>
      {state.kind === "loading" && <DetailsSkeleton />}
      {state.kind === "error" && <CandidateLoadError onRetry={retry} />}
      {state.kind === "notFound" && <CandidateNotFound listHref={listHref} />}
      {state.kind === "loaded" && (
        <LoadedCandidate
          candidate={state.data}
          roleId={roleId}
          listHref={listHref}
          onCandidateMissing={markNotFound}
          evaluationArea={renderEvaluation({ candidate: state.data, refresh, markCandidateMissing: markNotFound })}
          evaluationsArea={renderEvaluations(state.data)}
        />
      )}
    </div>
  );
}

type LoadedCandidateProps = {
  candidate: CandidateDetail;
  roleId: string;
  listHref: string;
  onCandidateMissing: () => void;
  evaluationArea: ReactNode;
  evaluationsArea: ReactNode;
};

// Desktop: the evaluation above the CV in the main column, then the Evaluations section, and the
// candidate card on the right. Tablet and mobile: one column in the order evaluation, CV,
// candidate card, Evaluations (Spec 5 and Spec 6 designs).
function LoadedCandidate({
  candidate,
  roleId,
  listHref,
  onCandidateMissing,
  evaluationArea,
  evaluationsArea,
}: LoadedCandidateProps) {
  const layout = useScreenLayout();
  const cv = useCvFile(roleId, candidate.id, candidate.cvFileName, onCandidateMissing);
  const { isDialogOpen, isDeleting, hasDeleteFailed, openDialog, closeDialog, confirmDelete } = useCandidateDelete(
    roleId,
    candidate,
    listHref,
  );
  const isUnavailable = cv.availability === "unavailable";

  return (
    <div className={`tl-enter ${styles.loaded}`}>
      <DetailsHeader
        candidate={candidate}
        listHref={listHref}
        showDownload={!isUnavailable}
        isDownloadBusy={cv.busyAction === "download"}
        onDownload={cv.download}
        onDelete={openDialog}
      />
      {cv.failedAction && !isUnavailable && <CvActionError failure={cv.failedAction} onRetry={cv.retryFailedAction} />}
      <div className={styles.grid}>
        <div className={styles.evaluationArea}>{evaluationArea}</div>
        <div className={styles.mainColumn}>
          {layout === "mobile" ? (
            <MobileFileCard
              fileName={candidate.cvFileName}
              cvText={candidate.cvText}
              availability={cv.availability}
              isOpenBusy={cv.busyAction === "open"}
              onOpenPdf={cv.openInNewTab}
            />
          ) : (
            <CvViewer
              fileName={candidate.cvFileName}
              cvText={candidate.cvText}
              availability={cv.availability}
              viewerLink={cv.viewerLink}
              isDownloadBusy={cv.busyAction === "download"}
              isOpenBusy={cv.busyAction === "open"}
              onReloadViewer={cv.reloadViewer}
              onOpenInNewTab={cv.openInNewTab}
              onDownload={cv.download}
            />
          )}
        </div>
        <div className={styles.sideColumn}>
          <CandidateInfoCard candidate={candidate} />
        </div>
        <div className={styles.evaluationsArea}>{evaluationsArea}</div>
      </div>
      {isDialogOpen && (
        <DeleteCandidateDialog
          candidate={candidate}
          isBusy={isDeleting}
          hasFailed={hasDeleteFailed}
          onCancel={closeDialog}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}

const CV_ACTION_ERRORS: Record<CvActionFailure, string> = {
  openBlocked: "The CV couldn’t be opened. Your browser may have blocked the new tab.",
  open: "The CV couldn’t be opened.",
  download: "The CV couldn’t be downloaded.",
};

// "CV action error" (S4-E22, S4-AC38, design frame C11): storage or the connection failed while a
// link was asked for, or the browser blocked the new tab. Not "File unavailable"; the rest of the
// page keeps working.
function CvActionError({ failure, onRetry }: { failure: CvActionFailure; onRetry: () => void }) {
  return (
    <div role="alert" className={styles.actionError}>
      <span className={styles.alertIconBox}>
        <CircleAlert aria-hidden="true" size={16} />
      </span>
      <span className={styles.actionErrorText}>{CV_ACTION_ERRORS[failure]}</span>
      <button type="button" onClick={onRetry} className={styles.retryLink}>
        Retry
      </button>
    </div>
  );
}

// Delete with confirmation (S4-B8 to S4-B10). One request however often Delete is pressed
// (S4-E3). An answer of "not found" means it was already deleted (another tab, or the first of
// two requests): the same success as a delete. On success the list opens with a toast.
function useCandidateDelete(roleId: string, candidate: CandidateDetail, listHref: string) {
  const router = useRouter();
  const showToast = useShowToast();
  // One candidate fewer can lift the role out of Full (UI-B2).
  const refreshSidebar = useShellRefresh();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasDeleteFailed, setHasDeleteFailed] = useState(false);
  const isSendingRef = useRef(false);

  function openDialog() {
    setHasDeleteFailed(false);
    setIsDialogOpen(true);
  }

  async function confirmDelete() {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    setIsDeleting(true);
    setHasDeleteFailed(false);
    try {
      await deleteCandidate(roleId, candidate.id);
    } catch (error) {
      const isAlreadyDeleted = error instanceof ApiError && error.kind === "not_found";
      if (!isAlreadyDeleted) {
        isSendingRef.current = false;
        setIsDeleting(false);
        if (!(error instanceof SessionExpiredError)) setHasDeleteFailed(true);
        return;
      }
    }
    refreshSidebar();
    showToast({ kind: "success", title: "Candidate deleted", body: `${candidate.name}’s CV file and all evaluations were deleted.` });
    // The page stays busy until the list opens. A page beyond the last is brought back by the
    // list (S4-E15).
    router.push(listHref);
  }

  return {
    isDialogOpen,
    isDeleting,
    hasDeleteFailed,
    openDialog,
    closeDialog: () => setIsDialogOpen(false),
    confirmDelete: () => void confirmDelete(),
  };
}
