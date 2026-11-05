"use client";

import { ChevronDown, EyeOff, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, type ChangeEvent } from "react";
import { CriteriaList } from "@/components/CriteriaList";
import { LoadingTitle, PageHeader } from "@/components/PageHeader";
import { Skeleton } from "@/components/Skeleton";
import { ApiError } from "@/lib/api/errors";
import { useLoader } from "@/lib/useLoader";
import { parseVersionNumber, versionHref } from "../../addresses";
import { getVersion, listVersions } from "../../api";
import { dateAtTime, evaluatedCountText, versionTitle } from "../../labels";
import type { VersionDetail, VersionSelection, VersionSummary } from "../../types";
import { HistoryMarker } from "../HistoryMarker";
import { HistoryRoleNotFound, VersionLoadError, VersionNotFound } from "../HistoryStates";
import { VersionCandidates } from "./VersionCandidates";
import styles from "./VersionDetails.module.css";

type VersionPageData =
  | {
      kind: "found";
      version: VersionDetail;
      // Every version of the role, for the selector (S6-B4).
      versions: VersionSummary[];
    }
  // The role is the user's, but it has no such version.
  | { kind: "versionMissing" };

type VersionDetailsPageProps = {
  roleId: string;
  // The version number as it is in the address.
  versionParam: string;
  // The selection for comparison (Spec 7), kept by the route.
  selection: VersionSelection;
};

// The version details page (screen 13, S6-B2 to S6-B10): the version exactly as saved, read only,
// with a selector to the other versions and the candidates evaluated with it. A version number
// that names no version shows Version not found without a request (S6-E9). Each state has exactly
// one h1 (UI-B10). There is no back link: the sidebar replaces it (UI-B6).
export function VersionDetailsPage({ roleId, versionParam, selection }: VersionDetailsPageProps) {
  const versionNumber = parseVersionNumber(versionParam);
  return (
    <div className={styles.page}>
      {versionNumber === null ? (
        <VersionNotFound roleId={roleId} />
      ) : (
        <VersionPage roleId={roleId} versionNumber={versionNumber} selection={selection} />
      )}
    </div>
  );
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.kind === "not_found";
}

// The versions list answers for the role and the version for itself, so a missing role (or
// someone else's, S1-B6) gives Role not found and a missing version of the user's own role gives
// Version not found. Any other failure is the page error (S6-E15).
async function loadVersionPage(roleId: string, versionNumber: number): Promise<VersionPageData> {
  const [versionResult, listResult] = await Promise.allSettled([
    getVersion(roleId, versionNumber),
    listVersions(roleId),
  ]);
  if (listResult.status === "rejected") throw listResult.reason;
  if (versionResult.status === "rejected") {
    if (isNotFound(versionResult.reason)) return { kind: "versionMissing" };
    throw versionResult.reason;
  }
  return { kind: "found", version: versionResult.value, versions: listResult.value.versions };
}

type VersionPageProps = {
  roleId: string;
  versionNumber: number;
  selection: VersionSelection;
};

function VersionPage({ roleId, versionNumber, selection }: VersionPageProps) {
  const load = useCallback(() => loadVersionPage(roleId, versionNumber), [roleId, versionNumber]);
  const { state, retry } = useLoader(load);
  // The candidates or the comparison found the role or the version gone (deleted meanwhile). That
  // answer cannot tell which of the two, so the page shows the design's Version not found.
  const [isGone, setIsGone] = useState(false);
  const markGone = useCallback(() => setIsGone(true), []);

  if (state.kind === "loading") return <VersionSkeleton />;
  if (state.kind === "error") return <VersionLoadError onRetry={retry} />;
  if (state.kind === "notFound") return <HistoryRoleNotFound />;
  if (state.data.kind === "versionMissing" || isGone) return <VersionNotFound roleId={roleId} />;

  const { version, versions } = state.data;
  return (
    <div className={`tl-enter ${styles.loaded}`}>
      <VersionHeader roleId={roleId} version={version} versions={versions} />
      <p className={styles.readOnlyLine}>
        <Lock aria-hidden="true" size={16} className={styles.lineIcon} />
        This is the version as it was saved. It cannot be changed.
      </p>
      <div className={styles.grid}>
        <section aria-labelledby="version-description-heading" className={styles.card}>
          <h2 id="version-description-heading" className={styles.cardHeading}>
            Description
          </h2>
          {/* Plain text, never HTML; line breaks as saved (S6-AC19, S6-E11). */}
          <p className={styles.description}>{version.description}</p>
        </section>
        <section aria-labelledby="version-criteria-heading" className={`${styles.card} ${styles.criteriaCard}`}>
          <div className={styles.cardIntro}>
            <h2 id="version-criteria-heading" className={styles.cardHeading}>
              Criteria
            </h2>
            <span className={styles.cardNote}>
              <EyeOff aria-hidden="true" size={16} />
              Never shown to candidates
            </span>
          </div>
          <CriteriaList criteria={version} />
        </section>
      </div>
      <VersionCandidates roleId={roleId} version={version} selection={selection} onVersionMissing={markGone} />
    </div>
  );
}

type VersionHeaderProps = {
  roleId: string;
  version: VersionDetail;
  versions: VersionSummary[];
};

// The Page Header with the role title as context and the Current badge beside the h1, then the
// created date and the count; the version selector on the right (below on mobile). The role title
// is not repeated in the date line, because the context line already shows it (owner decision,
// as on the evaluation page). The title, maximum applications, and link settings are not part of
// a version (S6-B3).
function VersionHeader({ roleId, version, versions }: VersionHeaderProps) {
  const router = useRouter();

  function chooseVersion(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = Number(event.target.value);
    if (chosen !== version.versionNumber) router.push(versionHref(roleId, chosen));
  }

  return (
    <div className={styles.header}>
      <div className={styles.headRow}>
        <div className={styles.titleBlock}>
          <div className={styles.titleLine}>
            <PageHeader title={versionTitle(version.versionNumber)} context={version.roleTitle} />
            {version.isCurrent && <HistoryMarker kind="current" />}
          </div>
          <span className={styles.meta}>
            Created {dateAtTime(version.createdAt)} · {evaluatedCountText(version.evaluatedCandidateCount)}
          </span>
        </div>
        <div className={styles.selectField}>
          <label htmlFor="version-select" className={styles.selectLabel}>
            Version
          </label>
          <div className={styles.selectBox}>
            <select id="version-select" value={version.versionNumber} onChange={chooseVersion} className={styles.select}>
              {versions.map((option) => (
                <option key={option.versionNumber} value={option.versionNumber}>
                  {versionTitle(option.versionNumber)}
                  {option.isCurrent ? " (Current)" : ""}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" size={16} className={styles.selectChevron} />
          </div>
        </div>
      </div>
    </div>
  );
}

// "Loading": the hidden busy h1 (UI-B10, as the design's Loading frame), then the page's shape.
function VersionSkeleton() {
  return (
    <div className={styles.loaded}>
      <LoadingTitle>Loading version</LoadingTitle>
      <div aria-hidden="true" className={styles.header}>
        <Skeleton width="calc(var(--tl-space-12) * 2)" height="var(--tl-space-1_5)" />
        <Skeleton width="min(calc(var(--tl-space-12) * 2 + var(--tl-space-3)), 100%)" height="var(--tl-space-5)" />
        <Skeleton width="min(calc(var(--tl-space-12) * 3 + var(--tl-space-4)), 100%)" height="var(--tl-space-1_75)" />
      </div>
      <div aria-hidden="true" className={styles.grid}>
        <div className={styles.card}>
          <Skeleton width="30%" height="var(--tl-space-2_5)" />
          <Skeleton width="100%" height="var(--tl-space-1_5)" />
          <Skeleton width="94%" height="var(--tl-space-1_5)" />
          <Skeleton width="80%" height="var(--tl-space-1_5)" />
          <Skeleton width="60%" height="var(--tl-space-1_5)" />
        </div>
        <div className={`${styles.card} ${styles.criteriaCard}`}>
          <Skeleton width="30%" height="var(--tl-space-2_5)" />
          <Skeleton width="70%" height="var(--tl-space-3_5)" />
          <Skeleton width="50%" height="var(--tl-space-3_5)" />
          <Skeleton width="40%" height="var(--tl-space-1_75)" />
          <Skeleton width="90%" height="var(--tl-space-4_5)" />
        </div>
      </div>
    </div>
  );
}
