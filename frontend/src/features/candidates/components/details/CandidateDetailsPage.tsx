"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Toast";
import { ApiError, SessionExpiredError, UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import { useLoader } from "@/lib/useLoader";
import { deleteCandidate, getCandidate } from "../../api";
import { listQueryToSearch, parseListQuery } from "../../listQuery";
import type { CandidateDetail } from "../../types";
import { useCvFile } from "../../useCvFile";
import { useScreenLayout } from "../../useScreenLayout";
import { CandidateInfoCard } from "./CandidateInfoCard";
import { CvViewer } from "./CvViewer";
import { DeleteCandidateDialog } from "./DeleteCandidateDialog";
import { DetailsHeader } from "./DetailsHeader";
import { CandidateLoadError, CandidateNotFound, DetailsSkeleton, EvaluationPlaceholders } from "./DetailsStates";
import { MobileFileCard } from "./MobileFileCard";
import styles from "./CandidateDetails.module.css";

type DetailsPageProps = {
  roleId: string;
  candidateId: string;
};

// The candidate details page (screen 10, Spec 4). Its address carries the list's filters, sort,
// and page, so "Back to candidates" and the page after a delete keep them (owner decision C).
export function CandidateDetailsPage({ roleId, candidateId }: DetailsPageProps) {
  const searchParams = useSearchParams();
  const listSearch = listQueryToSearch(parseListQuery(new URLSearchParams(searchParams.toString())).query);
  const listHref = `/roles/${roleId}/candidates${listSearch ? `?${listSearch}` : ""}`;
  const loadCandidate = useCallback(() => getCandidate(roleId, candidateId), [roleId, candidateId]);
  const { state, retry, markNotFound } = useLoader(loadCandidate);

  return (
    <div className={styles.page}>
      {state.kind === "loading" && <DetailsSkeleton />}
      {state.kind === "error" && <CandidateLoadError onRetry={retry} />}
      {state.kind === "notFound" && <CandidateNotFound listHref={listHref} />}
      {state.kind === "loaded" && (
        <LoadedCandidate candidate={state.data} roleId={roleId} listHref={listHref} onCandidateMissing={markNotFound} />
      )}
    </div>
  );
}

type LoadedCandidateProps = {
  candidate: CandidateDetail;
  roleId: string;
  listHref: string;
  onCandidateMissing: () => void;
};

function LoadedCandidate({ candidate, roleId, listHref, onCandidateMissing }: LoadedCandidateProps) {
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
      {cv.failedAction && !isUnavailable && <CvActionError onRetry={cv.retryFailedAction} />}
      <div className={styles.grid}>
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
        <EvaluationPlaceholders />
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

// "CV action error" (S4-E22, S4-AC38): storage or the connection failed while a link was asked
// for. Not "File unavailable"; the rest of the page keeps working. Not in the design yet.
function CvActionError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className={styles.actionError}>
      <span className={styles.alertIconBox}>
        <TriangleAlert aria-hidden="true" size={16} />
      </span>
      <span className={styles.actionErrorText}>{UNEXPECTED_ERROR_MESSAGE}</span>
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} isSmall hasTabletTouchTarget>
        Retry
      </Button>
    </div>
  );
}

// Delete with confirmation (S4-B8 to S4-B10). One request however often Delete is pressed
// (S4-E3). An answer of "not found" means it was already deleted (another tab, or the first of
// two requests): the same success as a delete. On success the list opens with a toast.
function useCandidateDelete(roleId: string, candidate: CandidateDetail, listHref: string) {
  const router = useRouter();
  const showToast = useToast();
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
    showToast({ title: "Candidate deleted", body: `${candidate.name}’s CV file and all evaluations were deleted.` });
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
