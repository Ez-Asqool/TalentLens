"use client";

import { CloudOff, Download, ExternalLink, FileText, FileX, Info, LoaderCircle, RefreshCw, Text, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type Ref } from "react";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { hasPdfViewer } from "../../browserTabs";
import { hasExpired, type FileAvailability, type ViewerLink } from "../../useCvFile";
import { ExtractedText } from "./ExtractedText";
import styles from "./CandidateDetails.module.css";

type View = "pdf" | "text";

type CvViewerProps = {
  fileName: string;
  cvText: string;
  availability: FileAvailability;
  viewerLink: ViewerLink;
  isDownloadBusy: boolean;
  isOpenBusy: boolean;
  onReloadViewer: () => void;
  onOpenInNewTab: () => void;
  onDownload: () => void;
};

// The CV tab on desktop and tablet (S4-B4, S4-AC32): one card with the "CV view" switch (PDF or
// Extracted text, buttons with aria-pressed, design), the file name, Open in new tab and Download,
// then the PDF in the browser's own viewer or the extracted text. The iframe has no sandbox and
// sends no referrer (D-53). It stays mounted while the text is shown, so a PDF already shown stays
// as it is (S4-B24). A browser without a PDF viewer opens on the text (S4-E21).
export function CvViewer(props: CvViewerProps) {
  const { fileName, cvText, availability, viewerLink, isDownloadBusy, isOpenBusy, onReloadViewer, onOpenInNewTab, onDownload } =
    props;
  const [canShowPdf] = useState(hasPdfViewer);
  const [view, setView] = useState<View>(canShowPdf ? "pdf" : "text");
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const textButtonRef = useRef<HTMLButtonElement>(null);

  // The viewer is shown again (it was unmounted, for example by the mobile layout) with a link
  // that expired meanwhile: ask for a new one instead of loading a dead link (S4-B24, S4-E20).
  useEffect(() => {
    if (canShowPdf && hasExpired(viewerLink)) onReloadViewer();
  }, [canShowPdf, viewerLink, onReloadViewer]);

  const isUnavailable = availability === "unavailable";
  const isPdfLoading =
    canShowPdf && (viewerLink.kind === "loading" || (viewerLink.kind === "ready" && loadedUrl !== viewerLink.url));

  // "View extracted text" moves focus to the switch's Extracted text button (design).
  function showText() {
    setView("text");
    textButtonRef.current?.focus();
  }

  return (
    <div className={styles.viewerCard}>
      <div className={styles.toolbar}>
        <div role="group" aria-label="CV view" className={styles.viewSwitch}>
          <ViewButton label="PDF" icon={FileText} isPressed={view === "pdf"} onPress={() => setView("pdf")} />
          <ViewButton label="Extracted text" icon={Text} isPressed={view === "text"} onPress={() => setView("text")} buttonRef={textButtonRef} />
        </div>
        <span className={styles.fileLabel}>
          <FileText aria-hidden="true" size={16} className={styles.mutedIcon} />
          <span className={styles.fileName}>{fileName}</span>
        </span>
        {!isUnavailable && (
          <div className={styles.toolButtons}>
            <button
              type="button"
              onClick={onOpenInNewTab}
              disabled={isPdfLoading || isOpenBusy}
              className={styles.toolButton}
            >
              <ExternalLink aria-hidden="true" size={16} />
              Open in new tab
            </button>
            <button
              type="button"
              onClick={onDownload}
              disabled={isPdfLoading || isDownloadBusy}
              aria-label={isDownloadBusy ? "Preparing download" : "Download CV"}
              className={styles.toolButton}
            >
              <Download aria-hidden="true" size={16} />
              Download
            </button>
          </div>
        )}
      </div>

      <div hidden={view !== "pdf"} className={styles.viewBody}>
        {isUnavailable ? (
          <FileUnavailable onShowText={showText} />
        ) : !canShowPdf ? (
          <NoPdfViewer />
        ) : (
          <PdfFrame
            fileName={fileName}
            viewerLink={viewerLink}
            isLoading={isPdfLoading}
            onLoaded={setLoadedUrl}
            onReload={onReloadViewer}
          />
        )}
      </div>

      <div hidden={view !== "text"} className={`${styles.viewBody} ${styles.textWell}`}>
        <span className={styles.textNote}>
          <Info aria-hidden="true" size={15} />
          The plain text the AI read from the PDF. Layout is not kept.
        </span>
        <ExtractedText text={cvText} label="Extracted CV text" isTall />
      </div>
    </div>
  );
}

type ViewButtonProps = {
  label: string;
  icon: LucideIcon;
  isPressed: boolean;
  onPress: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
};

function ViewButton({ label, icon: Icon, isPressed, onPress, buttonRef }: ViewButtonProps) {
  return (
    <button ref={buttonRef} type="button" aria-pressed={isPressed} onClick={onPress} className={styles.viewButton}>
      <Icon aria-hidden="true" size={15} />
      {label}
    </button>
  );
}

type PdfFrameProps = {
  fileName: string;
  viewerLink: ViewerLink;
  isLoading: boolean;
  onLoaded: (url: string) => void;
  onReload: () => void;
};

// "PDF loading": the page is ready, the viewer shows "Loading PDF…" over a page skeleton (S4 UI
// states). A storage error shows a generic error with a retry, not "File unavailable" (S4-E22,
// design frame C10). The message replaces "Loading PDF…", so it is said politely, the same way;
// not an alert, because it is part of what the tab shows when it opens (CR-2).
function PdfFrame({ fileName, viewerLink, isLoading, onLoaded, onReload }: PdfFrameProps) {
  if (viewerLink.kind === "failed") {
    return (
      <div className={styles.viewerMessage}>
        <span className={`${styles.messageIcon} ${styles.errorIcon}`}>
          <CloudOff aria-hidden="true" size={22} />
        </span>
        <p role="status" className={styles.messageLead}>
          The CV couldn’t be loaded right now.
        </p>
        <Button variant="secondary" icon={RefreshCw} onClick={onReload} isSmall hasTabletTouchTarget>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <div className={styles.frameBox}>
      {viewerLink.kind === "ready" && (
        <iframe
          key={viewerLink.url}
          src={viewerLink.url}
          title={`CV preview, ${fileName}`}
          referrerPolicy="no-referrer"
          onLoad={() => onLoaded(viewerLink.url)}
          className={styles.frame}
        />
      )}
      {isLoading && (
        <div aria-busy="true" className={styles.pdfLoading}>
          <div aria-hidden="true" className={styles.pdfSkeleton}>
            <Skeleton width="48%" height="22px" />
            <Skeleton width="30%" height="10px" />
            <Skeleton width="100%" height="8px" />
            <Skeleton width="92%" height="8px" />
            <Skeleton width="60%" height="10px" />
            <Skeleton width="96%" height="8px" />
            <Skeleton width="88%" height="8px" />
          </div>
          <span role="status" className={styles.loadingPill}>
            <LoaderCircle aria-hidden="true" size={16} className="tl-spin" />
            Loading PDF…
          </span>
        </div>
      )}
    </div>
  );
}

// S4-B26, S4-AC37: the file is missing from storage; the text is still there. A state of the page,
// not an alert (CR-2): the heading is found in place, and the text is said politely once when the
// state appears (the page learns it after opening, or when Open or Download finds the file gone).
function FileUnavailable({ onShowText }: { onShowText: () => void }) {
  return (
    <div className={styles.viewerMessage}>
      <span className={`${styles.messageIcon} ${styles.errorIcon}`}>
        <FileX aria-hidden="true" size={22} />
      </span>
      <h2 className={styles.messageTitle}>File unavailable</h2>
      <p role="status" className={styles.messageText}>
        The CV file can’t be shown or downloaded right now. The extracted text is still available, and the rest of this
        page works as usual.
      </p>
      <Button variant="secondary" icon={Text} onClick={onShowText} isSmall hasTabletTouchTarget>
        View extracted text
      </Button>
    </div>
  );
}

// S4-E21: the browser cannot show a PDF inside the page (owner decision B, Day 11; design frame
// C9b). Open in new tab and Download stay in the toolbar above.
function NoPdfViewer() {
  return (
    <div role="note" className={styles.viewerMessage}>
      <span className={`${styles.messageIcon} ${styles.mutedMessageIcon}`}>
        <Info aria-hidden="true" size={22} />
      </span>
      <p className={styles.messagePlain}>This browser can’t show the PDF here. Use Open in new tab or Download CV.</p>
    </div>
  );
}
