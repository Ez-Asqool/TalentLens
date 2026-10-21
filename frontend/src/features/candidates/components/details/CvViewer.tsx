"use client";

import { Download, ExternalLink, FileText, FileX, Info, LoaderCircle, MonitorX, RefreshCw, Text, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import { hasPdfViewer } from "../../browserTabs";
import { hasExpired, type FileAvailability, type ViewerLink } from "../../useCvFile";
import { ExtractedText } from "./ExtractedText";
import styles from "./CandidateDetails.module.css";

type Tab = "cv" | "text";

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

const TAB_IDS: Record<Tab, string> = { cv: "cv-tab-cv", text: "cv-tab-text" };
const PANEL_IDS: Record<Tab, string> = { cv: "cv-panel-cv", text: "cv-panel-text" };

// The CV on desktop and tablet (S4-B4, S4-AC32): the PDF itself in the browser's own viewer, as
// the primary panel, and the extracted text in a second tab. The iframe has no sandbox and sends
// no referrer (D-53). It stays mounted while the text tab is open, so a PDF already shown stays
// as it is (S4-B24). A browser without a PDF viewer opens on the text tab (S4-E21).
export function CvViewer(props: CvViewerProps) {
  const { fileName, cvText, availability, viewerLink, isDownloadBusy, isOpenBusy, onReloadViewer, onOpenInNewTab, onDownload } =
    props;
  const [canShowPdf] = useState(hasPdfViewer);
  const [tab, setTab] = useState<Tab>(canShowPdf ? "cv" : "text");
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const tabListRef = useRef<HTMLDivElement>(null);

  // The viewer is shown again (it was unmounted, for example by the mobile layout) with a link
  // that expired meanwhile: ask for a new one instead of loading a dead link (S4-B24, S4-E20).
  useEffect(() => {
    if (canShowPdf && hasExpired(viewerLink)) onReloadViewer();
  }, [canShowPdf, viewerLink, onReloadViewer]);

  const isUnavailable = availability === "unavailable";
  const isPdfLoading =
    canShowPdf && (viewerLink.kind === "loading" || (viewerLink.kind === "ready" && loadedUrl !== viewerLink.url));

  function selectTab(next: Tab, moveFocus: boolean) {
    setTab(next);
    if (moveFocus) tabListRef.current?.querySelector<HTMLElement>(`#${TAB_IDS[next]}`)?.focus();
  }

  // Arrow keys, Home, and End move between the two tabs (WAI-ARIA tabs pattern).
  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next: Tab = event.key === "Home" ? "cv" : event.key === "End" ? "text" : tab === "cv" ? "text" : "cv";
    selectTab(next, true);
  }

  return (
    <section aria-label="CV" className={styles.viewerCard}>
      <div ref={tabListRef} role="tablist" aria-label="CV views" onKeyDown={handleTabKey} className={styles.tabList}>
        <TabButton tab="cv" label="CV" icon={FileText} selected={tab} onSelect={(next) => selectTab(next, false)} />
        <TabButton tab="text" label="Extracted text" icon={Text} selected={tab} onSelect={(next) => selectTab(next, false)} />
      </div>

      <div role="tabpanel" id={PANEL_IDS.cv} aria-labelledby={TAB_IDS.cv} hidden={tab !== "cv"} className={styles.panel}>
        <div className={styles.toolbar}>
          <FileText aria-hidden="true" size={16} className={styles.mutedIcon} />
          <span className={styles.fileName}>{fileName}</span>
          <span className={styles.toolbarSpacer} />
          {!isUnavailable && (
            <>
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
            </>
          )}
        </div>
        {isUnavailable ? (
          <FileUnavailable onShowText={() => selectTab("text", true)} />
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

      <div role="tabpanel" id={PANEL_IDS.text} aria-labelledby={TAB_IDS.text} hidden={tab !== "text"} className={styles.panel}>
        <div className={styles.toolbar}>
          <Info aria-hidden="true" size={16} className={styles.mutedIcon} />
          <span className={styles.toolbarNote}>The plain text the AI read from the PDF. Layout is not kept.</span>
        </div>
        <ExtractedText text={cvText} label="Extracted CV text" isTall />
      </div>
    </section>
  );
}

type TabButtonProps = {
  tab: Tab;
  label: string;
  icon: typeof FileText;
  selected: Tab;
  onSelect: (tab: Tab) => void;
};

function TabButton({ tab, label, icon: Icon, selected, onSelect }: TabButtonProps) {
  const isSelected = tab === selected;
  return (
    <button
      type="button"
      role="tab"
      id={TAB_IDS[tab]}
      aria-selected={isSelected}
      aria-controls={PANEL_IDS[tab]}
      tabIndex={isSelected ? 0 : -1}
      onClick={() => onSelect(tab)}
      className={styles.tab}
    >
      <Icon aria-hidden="true" size={16} />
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
// states). A storage error shows the generic error with a retry, not "File unavailable" (S4-E22).
function PdfFrame({ fileName, viewerLink, isLoading, onLoaded, onReload }: PdfFrameProps) {
  if (viewerLink.kind === "failed") {
    return (
      <div role="alert" className={styles.viewerMessage}>
        <span className={`${styles.messageIcon} ${styles.errorIcon}`}>
          <TriangleAlert aria-hidden="true" size={22} />
        </span>
        <h2 className={styles.messageTitle}>The CV couldn’t be shown</h2>
        <p className={styles.messageText}>{UNEXPECTED_ERROR_MESSAGE}</p>
        <Button variant="secondary" icon={RefreshCw} onClick={onReload} isSmall hasTabletTouchTarget>
          Retry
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

// S4-B26, S4-AC37: the file is missing from storage; the text is still there.
function FileUnavailable({ onShowText }: { onShowText: () => void }) {
  return (
    <div role="alert" className={styles.viewerMessage}>
      <span className={`${styles.messageIcon} ${styles.errorIcon}`}>
        <FileX aria-hidden="true" size={22} />
      </span>
      <h2 className={styles.messageTitle}>File unavailable</h2>
      <p className={styles.messageText}>
        The CV file can’t be shown or downloaded right now. The extracted text is still available, and the rest of this
        page works as usual.
      </p>
      <Button variant="secondary" icon={Text} onClick={onShowText} isSmall hasTabletTouchTarget>
        View extracted text
      </Button>
    </div>
  );
}

// S4-E21: the browser cannot show a PDF inside the page (owner decision B, Day 11; not in the
// design yet). Open in new tab and Download stay in the toolbar above.
function NoPdfViewer() {
  return (
    <div className={styles.viewerMessage}>
      <span className={`${styles.messageIcon} ${styles.mutedMessageIcon}`}>
        <MonitorX aria-hidden="true" size={22} />
      </span>
      <h2 className={styles.messageTitle}>The PDF can’t be shown here</h2>
      <p className={styles.messageText}>This browser can’t show the PDF here. Use Open in new tab or Download CV.</p>
    </div>
  );
}
