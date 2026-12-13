"use client";

import { CircleAlert } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { CandidateNotFound } from "@/components/NotFoundStates";
import { useShellRefresh } from "@/components/ShellContext";
import { Tabs } from "@/components/Tabs";
import { useShowToast } from "@/components/ToastStack";
import { SessionExpiredError, isNotFound } from "@/lib/api/errors";
import { listQueryToSearch, parseListQuery } from "@/lib/listQuery";
import { useLoader } from "@/lib/useLoader";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { deleteCandidate, getCandidate } from "../../api";
import { DETAILS_TABS, parseDetailsTab, searchWithTab, type DetailsTab } from "../../detailsTab";
import type { CandidateDetail } from "../../types";
import { useCandidateRefresh } from "../../useCandidateRefresh";
import { useCvFile, type CvActionFailure } from "../../useCvFile";
import { CandidateTab } from "./CandidateTab";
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
  // The list of all the candidate's evaluations (Spec 6), also given by the route. Its tab stays
  // mounted once opened; isShown says whether it is the open tab.
  renderEvaluations: (candidate: CandidateDetail, isShown: boolean) => ReactNode;
};

// The candidate details page (screen 10, Spec 4). Its address carries the list's filters, sort,
// and page, so "Back to candidates" and the page after a delete keep them (owner decision C,
// S4-B34), and the open tab as `?tab=` (S4-B30).
export function CandidateDetailsPage({ roleId, candidateId, renderEvaluation, renderEvaluations }: DetailsPageProps) {
  const searchParams = useSearchParams();
  const listSearch = listQueryToSearch(parseListQuery(new URLSearchParams(searchParams.toString())).query);
  const listHref = `/roles/${roleId}/candidates${listSearch ? `?${listSearch}` : ""}`;
  const [tab, selectTab] = useDetailsTab(`/roles/${roleId}/candidates/${candidateId}`);
  const loadCandidate = useCallback(() => getCandidate(roleId, candidateId), [roleId, candidateId]);
  const { state, retry, replaceData, markNotFound } = useLoader(loadCandidate);
  // Once this page has deleted the candidate the list is opening: the refresh stops, so a "not
  // found" answer cannot flash Not found under the toast (CR-4).
  const [isDeleted, setIsDeleted] = useState(false);
  const markDeleted = useCallback(() => setIsDeleted(true), []);
  const refresh = useCandidateRefresh(
    loadCandidate,
    state.kind === "loaded" ? state.data : null,
    replaceData,
    markNotFound,
    isDeleted,
  );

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
          tab={tab}
          onSelectTab={selectTab}
          onCandidateMissing={markNotFound}
          onDeleted={markDeleted}
          evaluationArea={renderEvaluation({ candidate: state.data, refresh, markCandidateMissing: markNotFound })}
          evaluationsArea={renderEvaluations(state.data, tab === "evaluations")}
        />
      )}
    </div>
  );
}

// The open tab: read from `?tab=` (also after back and forward), written with a replace, so a tab
// switch adds no history entry and Back leaves the page (architecture.md section 10).
function useDetailsTab(pagePath: string): [DetailsTab, (tab: DetailsTab) => void] {
  const router = useRouter();
  const searchParams = useSearchParams();
  const addressTab = parseDetailsTab(searchParams.get("tab"));
  const [tab, setTab] = useState(addressTab);
  const [seenAddressTab, setSeenAddressTab] = useState(addressTab);
  if (addressTab !== seenAddressTab) {
    setSeenAddressTab(addressTab);
    setTab(addressTab);
  }

  function selectTab(next: DetailsTab) {
    setTab(next);
    router.replace(`${pagePath}?${searchWithTab(searchParams.toString(), next)}`, { scroll: false });
  }

  return [tab, selectTab];
}

// The tabs whose panels stay mounted once opened (keptPanels).
type KeptTab = "cv" | "evaluations";

function isKeptTab(tab: DetailsTab): tab is KeptTab {
  return tab === "cv" || tab === "evaluations";
}

type LoadedCandidateProps = {
  candidate: CandidateDetail;
  roleId: string;
  listHref: string;
  tab: DetailsTab;
  onSelectTab: (tab: DetailsTab) => void;
  onCandidateMissing: () => void;
  // The delete succeeded; the list is opening.
  onDeleted: () => void;
  evaluationArea: ReactNode;
  evaluationsArea: ReactNode;
};

// The header, then four tabs (S4-B4, S4-B30): Evaluation (Spec 5), CV, Evaluations (Spec 6),
// Candidate. The CV tab stays mounted once opened, so a PDF already shown is not loaded again on
// return (S4-B24, design note); so does the Evaluations tab, so its list shows at once on return
// and is refreshed in the background.
function LoadedCandidate({
  candidate,
  roleId,
  listHref,
  tab,
  onSelectTab,
  onCandidateMissing,
  onDeleted,
  evaluationArea,
  evaluationsArea,
}: LoadedCandidateProps) {
  const cv = useCvFile(roleId, candidate.id, candidate.cvFileName, onCandidateMissing);
  const { isDialogOpen, isDeleting, hasDeleteFailed, openDialog, closeDialog, confirmDelete } = useCandidateDelete(
    roleId,
    candidate,
    listHref,
    onDeleted,
  );
  const isUnavailable = cv.availability === "unavailable";
  const panels: Record<Exclude<DetailsTab, KeptTab>, ReactNode> = {
    evaluation: evaluationArea,
    candidate: <CandidateTab candidate={candidate} />,
  };

  return (
    <div className={`tl-enter ${styles.loaded}`}>
      <DetailsHeader
        candidate={candidate}
        listHref={listHref}
        showsScore={tab !== "evaluation"}
        showDownload={!isUnavailable}
        isDownloadBusy={cv.busyAction === "download"}
        onDownload={cv.download}
        onDelete={openDialog}
      />
      {cv.failedAction && !isUnavailable && <CvActionError failure={cv.failedAction} onRetry={cv.retryFailedAction} />}
      <Tabs
        label="Candidate sections"
        tabs={DETAILS_TABS}
        selectedKey={tab}
        onSelect={onSelectTab}
        keptPanels={{ cv: <CvTab candidate={candidate} cv={cv} />, evaluations: evaluationsArea }}
      >
        {!isKeptTab(tab) && panels[tab]}
      </Tabs>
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

// Desktop and tablet: the viewer card. Mobile: no embedded viewer, the file card and the text
// (S4-B25).
function CvTab({ candidate, cv }: { candidate: CandidateDetail; cv: ReturnType<typeof useCvFile> }) {
  const layout = useScreenLayout();
  if (layout === "mobile") {
    return (
      <MobileFileCard
        fileName={candidate.cvFileName}
        cvText={candidate.cvText}
        availability={cv.availability}
        isOpenBusy={cv.busyAction === "open"}
        onOpenPdf={cv.openInNewTab}
      />
    );
  }
  return (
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
        Try again
      </button>
    </div>
  );
}

// Delete with confirmation (S4-B8 to S4-B10). One request however often Delete is pressed
// (S4-E3). An answer of "not found" means it was already deleted (another tab, or the first of
// two requests): the same success as a delete. On success the list opens with a toast.
function useCandidateDelete(roleId: string, candidate: CandidateDetail, listHref: string, onDeleted: () => void) {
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
      const isAlreadyDeleted = isNotFound(error);
      if (!isAlreadyDeleted) {
        isSendingRef.current = false;
        setIsDeleting(false);
        if (!(error instanceof SessionExpiredError)) setHasDeleteFailed(true);
        return;
      }
    }
    onDeleted();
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
