"use client";

import { ChevronRight, Users } from "lucide-react";
import Link from "next/link";
import { useCallback } from "react";
import { RoleNotFound } from "@/components/NotFoundStates";
import { LoadingTitle, PageHeader } from "@/components/PageHeader";
import { Skeleton } from "@/components/Skeleton";
import { useLoader } from "@/lib/useLoader";
import { useScreenLayout, type ScreenLayout } from "@/lib/useScreenLayout";
import { versionHref } from "../../addresses";
import { listVersions } from "../../api";
import { dateAtTime, evaluatedCountText, versionTitle, versionsText } from "../../labels";
import type { VersionList, VersionSummary } from "../../types";
import { useRetryAnnouncement } from "../../useRetryAnnouncement";
import { HistoryMarker } from "../HistoryMarker";
import { VersionsLoadError } from "../HistoryStates";
import styles from "./VersionsList.module.css";

const SKELETON_CARDS = 4;

// The versions list of a role (screen 12, S6-B1, S6-B18): every criteria version, newest first,
// each its own card with no outer container (D-75), and no pagination (S6-E13). Each state has
// exactly one h1 (UI-B10). There is no back link: the sidebar replaces it (UI-B6).
export function VersionsListPage({ roleId }: { roleId: string }) {
  const load = useCallback(() => listVersions(roleId), [roleId]);
  const loader = useLoader(load);
  const { announcement, retry } = useRetryAnnouncement(loader.state, "Versions loaded.", loader.retry);
  const { state } = loader;

  return (
    <div className={styles.page}>
      <p aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      {state.kind === "loading" && <VersionsSkeleton />}
      {state.kind === "error" && (
        <>
          {/* The role title is not known, so the header has no context line. */}
          <VersionsHeader />
          <VersionsLoadError onRetry={retry} />
        </>
      )}
      {state.kind === "notFound" && <RoleNotFound />}
      {state.kind === "loaded" && <LoadedVersions roleId={roleId} list={state.data} />}
    </div>
  );
}

function VersionsHeader({ list }: { list?: VersionList }) {
  return (
    <div className={styles.header}>
      <PageHeader title="History" context={list?.roleTitle} />
      {list && <span className={styles.count}>{versionsText(list.versions.length)}</span>}
    </div>
  );
}

function LoadedVersions({ roleId, list }: { roleId: string; list: VersionList }) {
  const layout = useScreenLayout();
  return (
    <div className={`tl-enter ${styles.loaded}`}>
      <VersionsHeader list={list} />
      <ol aria-label="Criteria versions, newest first" className={styles.list}>
        {list.versions.map((version) => (
          <li key={version.versionNumber} className={styles.item}>
            <VersionCard roleId={roleId} version={version} layout={layout} />
          </li>
        ))}
      </ol>
    </div>
  );
}

// Desktop: version, created date, count. Tablet folds the date under the version; mobile also
// the count (design frames 04, Versions Screens.dc.html).
function VersionCard({ roleId, version, layout }: { roleId: string; version: VersionSummary; layout: ScreenLayout }) {
  const created = `Created ${dateAtTime(version.createdAt)}`;
  const count = evaluatedCountText(version.evaluatedCandidateCount);
  return (
    <Link href={versionHref(roleId, version.versionNumber)} className={`tl-press ${styles.card}`}>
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
        <span className={styles.countWithIcon}>
          <Users aria-hidden="true" size={16} className={styles.mutedIcon} />
          {count}
        </span>
      )}
      <ChevronRight aria-hidden="true" size={16} className={styles.mutedIcon} />
    </Link>
  );
}

// "Loading": the hidden busy h1 (UI-B10, not the design's visible title), then skeletons in the
// shape of the header and the cards.
function VersionsSkeleton() {
  return (
    <>
      <LoadingTitle>Loading versions</LoadingTitle>
      <div aria-hidden="true" className={styles.header}>
        <Skeleton width="calc(var(--tl-space-12) * 2)" height="var(--tl-space-1_5)" />
        <Skeleton width="min(calc(var(--tl-space-12) * 3), 100%)" height="var(--tl-space-5)" />
        <Skeleton width="calc(var(--tl-space-10) + var(--tl-space-1_25))" height="var(--tl-space-1_5)" />
      </div>
      <div aria-hidden="true" className={styles.list}>
        {Array.from({ length: SKELETON_CARDS }, (_, index) => (
          <div key={index} className={styles.skeletonCard}>
            <Skeleton width="calc(var(--tl-space-12) + var(--tl-space-1_75))" height="var(--tl-space-2_5)" />
            <Skeleton width="min(calc(var(--tl-space-12) * 2 + var(--tl-space-3)), 50%)" height="var(--tl-space-1_5)" />
            <Skeleton width="calc(var(--tl-space-12) + var(--tl-space-6) + var(--tl-space-0_75))" height="var(--tl-space-1_5)" />
          </div>
        ))}
      </div>
    </>
  );
}
