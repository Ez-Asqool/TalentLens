"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useShowToast } from "@/components/ToastStack";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { CV_LINK_EXPIRY_MINUTES } from "@/lib/constants";
import { createCvLink } from "./api";
import { openBlankTab, showInTab, startDownload } from "./browserTabs";
import type { CvLink } from "./types";

// Whether the CV file is in storage. Known after the first link request (S4-B26).
export type FileAvailability = "unknown" | "available" | "unavailable";

// The link the embedded viewer shows (S4-B23). "failed" is a storage or network error (S4-E22),
// never a missing file, which is `FileAvailability` "unavailable".
export type ViewerLink =
  | { kind: "loading" }
  // receivedAt is the browser's own time when the link arrived (see hasExpired).
  | { kind: "ready"; url: string; receivedAt: number }
  | { kind: "failed" }
  | { kind: "none" };

const LINK_LIFETIME_MILLISECONDS = CV_LINK_EXPIRY_MINUTES * 60 * 1000;

// A viewer shown again (after a layout change, for example) with an expired link must ask for a
// new one (S4-B24); a PDF that is already shown keeps its link. The age is measured on the
// browser's clock from when the link arrived, not from the server's expiry time: a computer clock
// that is off would otherwise make every new link look expired and ask again without end.
export function hasExpired(link: ViewerLink): boolean {
  return link.kind === "ready" && Date.now() - link.receivedAt >= LINK_LIFETIME_MILLISECONDS;
}

export type CvAction = "open" | "download";

// A failed action: the link request failed (S4-E22), or the browser blocked the new tab.
export type CvActionFailure = CvAction | "openBlocked";

type CvFile = {
  availability: FileAvailability;
  viewerLink: ViewerLink;
  // Asks for a new viewer link and loads the viewer again (S4-B24).
  reloadViewer: () => void;
  busyAction: CvAction | null;
  // The last action failed with a generic error; it can be retried (S4-E22).
  failedAction: CvActionFailure | null;
  openInNewTab: () => void;
  download: () => void;
  retryFailedAction: () => void;
};

type LinkFailure = "unavailable" | "missing" | "sessionExpired" | "failed";

// Why a link request failed: the file is missing (cv_unavailable, S4-E4), the candidate is gone
// (S4-E23), the session ended (the user is on the way to login), or anything else (S4-E22).
function linkFailure(error: unknown): LinkFailure {
  if (error instanceof SessionExpiredError) return "sessionExpired";
  if (error instanceof ApiError && error.code === "cv_unavailable") return "unavailable";
  if (error instanceof ApiError && error.kind === "not_found") return "missing";
  return "failed";
}

// The CV file of the details page. Every use gets its own new signed link, created after the
// ownership check (S4-B23, S4-AC34), so an expired link never shows an error (S4-B24, S4-AC35).
// When the page opens, one "view" link is asked for in every layout: it feeds the viewer, and it
// tells the page whether the file is there, also on mobile (owner decision A, Day 11).
export function useCvFile(
  roleId: string,
  candidateId: string,
  fileName: string,
  onCandidateMissing: () => void,
): CvFile {
  const showToast = useShowToast();
  const [availability, setAvailability] = useState<FileAvailability>("unknown");
  const [viewerLink, setViewerLink] = useState<ViewerLink>({ kind: "loading" });
  const [viewerAttempt, setViewerAttempt] = useState(0);
  const [busyAction, setBusyAction] = useState<CvAction | null>(null);
  const [failedAction, setFailedAction] = useState<CvActionFailure | null>(null);
  // One action at a time: a second press while a link is requested is ignored.
  const isActionRunningRef = useRef(false);
  const onCandidateMissingRef = useRef(onCandidateMissing);

  useEffect(() => {
    onCandidateMissingRef.current = onCandidateMissing;
  }, [onCandidateMissing]);

  useEffect(() => {
    let isCurrent = true;
    createCvLink(roleId, candidateId, "view").then(
      (link) => {
        if (!isCurrent) return;
        setAvailability("available");
        setViewerLink({ kind: "ready", url: link.url, receivedAt: Date.now() });
      },
      (error: unknown) => {
        if (!isCurrent) return;
        const failure = linkFailure(error);
        if (failure === "unavailable") setAvailability("unavailable");
        if (failure === "missing") onCandidateMissingRef.current();
        setViewerLink({ kind: failure === "failed" ? "failed" : "none" });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [roleId, candidateId, viewerAttempt]);

  const reloadViewer = useCallback(() => {
    setViewerLink({ kind: "loading" });
    setViewerAttempt((current) => current + 1);
  }, []);

  async function runAction(action: CvAction, handleLink: (link: CvLink) => void, onFailure: () => void) {
    isActionRunningRef.current = true;
    setBusyAction(action);
    setFailedAction(null);
    try {
      const link = await createCvLink(roleId, candidateId, action === "download" ? "download" : "view");
      setAvailability("available");
      handleLink(link);
    } catch (error) {
      onFailure();
      const failure = linkFailure(error);
      if (failure === "unavailable") setAvailability("unavailable");
      else if (failure === "missing") onCandidateMissingRef.current();
      else if (failure === "failed") setFailedAction(action);
    } finally {
      isActionRunningRef.current = false;
      setBusyAction(null);
    }
  }

  function openInNewTab() {
    if (isActionRunningRef.current) return;
    // Opened during the click, before the link exists (owner decision D, Day 11).
    const tab = openBlankTab();
    if (!tab) {
      setFailedAction("openBlocked");
      return;
    }
    void runAction(
      "open",
      (link) => {
        showInTab(tab, link.url);
        // A notice: the design's own icons here are not a stack kind (owner decision, Day 18).
        showToast({
          kind: "notice",
          title: "Opened in a new tab",
          body: `${fileName}, using a secure link that expires shortly.`,
        });
      },
      () => tab.close(),
    );
  }

  function download() {
    if (isActionRunningRef.current) return;
    void runAction(
      "download",
      (link) => {
        startDownload(link.url);
        showToast({ kind: "notice", title: "Download started", body: fileName });
      },
      () => {},
    );
  }

  function retryFailedAction() {
    if (failedAction === "open" || failedAction === "openBlocked") openInNewTab();
    else download();
  }

  return {
    availability,
    viewerLink,
    reloadViewer,
    busyAction,
    failedAction,
    openInNewTab,
    download,
    retryFailedAction,
  };
}
