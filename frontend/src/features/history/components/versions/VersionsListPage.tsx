"use client";

import { ChevronRight, RefreshCw, TriangleAlert, Users } from "lucide-react";
import Link from "next/link";
import { useCallback } from "react";
import { Button } from "@/components/Button";
import { RoleNotFound } from "@/components/NotFoundStates";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { useLoader } from "@/lib/useLoader";
import { useScreenLayout, type ScreenLayout } from "@/lib/useScreenLayout";
import { versionHref } from "../../addresses";
import { listVersions } from "../../api";
import { dateAtTime, evaluatedCountText, versionTitle, versionsText } from "../../labels";
import type { VersionList, VersionSummary } from "../../types";
import { useRetryAnnouncement } from "../../useRetryAnnouncement";
import { HistoryHeader } from "../HistoryHeader";
import { HistoryMarker } from "../HistoryMarker";
import shell from "../History.module.css";
import styles from "./VersionsList.module.css";
import { useHideShellPlace } from "@/components/ShellContext";

const SKELETON_ROWS = 4;

// The versions list of a role (screen 12, S6-B1): every criteria version, newest first, with no
// pagination (S6-E13). Each whole row links to the version.
export function VersionsListPage({ roleId }: { roleId: string }) {
  const load = useCallback(() => listVersions(roleId), [roleId]);
  const loader = useLoader(load);
  const { announcement, retry } = useRetryAnnouncement(loader.state, "Versions loaded.", loader.retry);
  const { state } = loader;

  return (
    <div className={shell.page}>
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      {state.kind === "loading" && <VersionsSkeleton />}
      {state.kind === "error" && <VersionsLoadError onRetry={retry} />}
      {state.kind === "notFound" && <RoleNotFound />}
      {state.kind === "loaded" && <LoadedVersions roleId={roleId} list={state.data} />}
    </div>
  );
}

function LoadedVersions({ roleId, list }: { roleId: string; list: VersionList }) {
  const layout = useScreenLayout();
  return (
    <div className={`tl-enter ${shell.stack}`}>
      <HistoryHeader
        overline="History"
        title={<h1 className={shell.title}>{list.roleTitle}</h1>}
      >
        <span className={shell.meta}>{versionsText(list.versions.length)}</span>
      </HistoryHeader>
      <ol aria-label="Criteria versions, newest first" className={styles.list}>
        {list.versions.map((version) => (
          <li key={version.versionNumber} className={styles.item}>
            <VersionRow roleId={roleId} version={version} layout={layout} />
          </li>
        ))}
      </ol>
    </div>
  );
}

// Desktop: version, created date, count. Tablet folds the date under the version; mobile also
// the count (design frames H1 to H4).
function VersionRow({ roleId, version, layout }: { roleId: string; version: VersionSummary; layout: ScreenLayout }) {
  const created = `Created ${dateAtTime(version.createdAt)}`;
  const count = evaluatedCountText(version.evaluatedCandidateCount);
  return (
    <Link href={versionHref(roleId, version.versionNumber)} className={`tl-press ${styles.row}`}>
      <span className={styles.main}>
        <span className={styles.titleLine}>
          <span className={styles.versionTitle}>{versionTitle(version.versionNumber)}</span>
          {version.isCurrent && <HistoryMarker kind="current" />}
        </span>
        {layout !== "desktop" && <span className={styles.muted}>{created}</span>}
        {layout === "mobile" && <span className={styles.countText}>{count}</span>}
      </span>
      {layout === "desktop" && <span className={styles.muted}>{created}</span>}
      {layout !== "mobile" && (
        <span className={styles.count}>
          <Users aria-hidden="true" size={16} className={styles.mutedIcon} />
          {count}
        </span>
      )}
      <ChevronRight aria-hidden="true" size={16} className={styles.mutedIcon} />
    </Link>
  );
}

function VersionsLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="History couldn’t be loaded"
      description="The connection was interrupted before the versions arrived. Nothing has been lost."
      isAlert
      isPageHeading
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </StateBlock>
  );
}

// "Loading": skeleton rows in the shape of the list; announced once for screen readers.
function VersionsSkeleton() {
  return (
    <div className={shell.stack}>
      <p role="status" className="visually-hidden">
        Loading versions
      </p>
      <div aria-hidden="true" className={shell.skeletonHeader}>
        <Skeleton width="80px" height="11px" />
        <Skeleton width="min(360px, 100%)" height="40px" />
        <Skeleton width="90px" height="12px" />
      </div>
      <div aria-hidden="true" className={styles.list}>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className={`${styles.item} ${styles.skeletonRow}`}>
            <Skeleton width="110px" height="20px" />
            <Skeleton width="min(220px, 50%)" height="12px" />
            <Skeleton width="150px" height="12px" />
          </div>
        ))}
      </div>
    </div>
  );
}
