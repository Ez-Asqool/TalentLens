"use client";

import { ChevronDown, EyeOff, Lock, RefreshCw, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, type ChangeEvent } from "react";
import { Button } from "@/components/Button";
import { CriteriaList } from "@/components/CriteriaList";
import { RoleNotFound } from "@/components/NotFoundStates";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { useLoader } from "@/lib/useLoader";
import { historyHref, parseVersionNumber, versionHref } from "../../addresses";
import { getVersion, listVersions } from "../../api";
import { dateAtTime, evaluatedCountText, versionTitle } from "../../labels";
import type { VersionDetail, VersionSummary } from "../../types";
import { HistoryHeader } from "../HistoryHeader";
import { HistoryMarker } from "../HistoryMarker";
import shell from "../History.module.css";
import { VersionCandidates } from "./VersionCandidates";
import styles from "./VersionDetails.module.css";

type VersionPageData = {
  version: VersionDetail;
  // Every version of the role, for the selector (S6-B4).
  versions: VersionSummary[];
};

type VersionDetailsPageProps = {
  roleId: string;
  // The version number as it is in the address.
  versionParam: string;
};

// The version details page (screen 13, S6-B2 to S6-B10): the version exactly as saved, read only,
// with a selector to the other versions and the candidates evaluated with it. A version number
// that names no version shows Not found without a request (S6-E9).
export function VersionDetailsPage({ roleId, versionParam }: VersionDetailsPageProps) {
  const versionNumber = parseVersionNumber(versionParam);
  return (
    <div className={shell.page}>
      {versionNumber === null ? <RoleNotFound /> : <VersionPage roleId={roleId} versionNumber={versionNumber} />}
    </div>
  );
}

function VersionPage({ roleId, versionNumber }: { roleId: string; versionNumber: number }) {
  const load = useCallback(async (): Promise<VersionPageData> => {
    const [version, list] = await Promise.all([getVersion(roleId, versionNumber), listVersions(roleId)]);
    return { version, versions: list.versions };
  }, [roleId, versionNumber]);
  const { state, retry, markNotFound } = useLoader(load);
  // The candidates ticked for comparison (S6-B10). Kept while the page, filters, or sort change;
  // the route gives each version its own page, so switching versions starts with none (Spec 7).
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  function toggle(candidateId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(candidateId)) next.delete(candidateId);
      else next.add(candidateId);
      return next;
    });
  }

  if (state.kind === "loading") return <VersionSkeleton />;
  if (state.kind === "error") return <VersionLoadError onRetry={retry} />;
  if (state.kind === "notFound") return <RoleNotFound />;

  const { version, versions } = state.data;
  return (
    <div className={`tl-enter ${shell.stack}`}>
      <VersionHeader roleId={roleId} version={version} versions={versions} />
      <p className={styles.readOnlyLine}>
        <Lock aria-hidden="true" size={16} className={styles.lineIcon} />
        This is the version as it was saved. It cannot be changed.
      </p>
      <div className={styles.grid}>
        <section aria-labelledby="version-description-heading" className={`${styles.card} ${styles.descriptionCard}`}>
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
      <VersionCandidates
        roleId={roleId}
        version={version}
        selected={selected}
        onToggle={toggle}
        onVersionMissing={markNotFound}
      />
    </div>
  );
}

type VersionHeaderProps = {
  roleId: string;
  version: VersionDetail;
  versions: VersionSummary[];
};

// Title with the Current label, the role title as context, the created date, and the count; the
// version selector on the right (below on mobile). The title, maximum applications, and link
// settings are not part of a version (S6-B3).
function VersionHeader({ roleId, version, versions }: VersionHeaderProps) {
  const router = useRouter();

  function chooseVersion(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = Number(event.target.value);
    if (chosen !== version.versionNumber) router.push(versionHref(roleId, chosen));
  }

  return (
    <HistoryHeader
      overline="History"
      backLabel="Back to history"
      backHref={historyHref(roleId)}
      title={null}
    >
      <div className={styles.headRow}>
        <div className={styles.titleBlock}>
          <div className={styles.titleLine}>
            <h1 className={shell.title}>{versionTitle(version.versionNumber)}</h1>
            {version.isCurrent && <HistoryMarker kind="current" />}
          </div>
          <span className={shell.meta}>
            {version.roleTitle} · Created {dateAtTime(version.createdAt)} ·{" "}
            {evaluatedCountText(version.evaluatedCandidateCount)}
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
    </HistoryHeader>
  );
}

// "History data fails to load" for the version itself (S6-E14, S6-E15). The block is the page's
// only content, so its title is the h1.
function VersionLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="Version couldn’t be loaded"
      description="The connection was interrupted before the version arrived. Nothing has been lost."
      isAlert
      isPageHeading
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </StateBlock>
  );
}

// "Loading": the page's shape (design frame V4); announced once for screen readers.
function VersionSkeleton() {
  return (
    <div className={shell.stack}>
      <p role="status" className="visually-hidden">
        Loading version
      </p>
      <div aria-hidden="true" className={shell.skeletonHeader}>
        <Skeleton width="80px" height="11px" />
        <Skeleton width="min(220px, 100%)" height="40px" />
        <Skeleton width="min(320px, 100%)" height="14px" />
      </div>
      <div aria-hidden="true" className={styles.grid}>
        <div className={`${styles.card} ${styles.descriptionCard}`}>
          <Skeleton width="30%" height="20px" />
          <Skeleton width="100%" height="12px" />
          <Skeleton width="94%" height="12px" />
          <Skeleton width="80%" height="12px" />
          <Skeleton width="60%" height="12px" />
        </div>
        <div className={`${styles.card} ${styles.criteriaCard}`}>
          <Skeleton width="30%" height="20px" />
          <Skeleton width="70%" height="28px" />
          <Skeleton width="50%" height="28px" />
          <Skeleton width="40%" height="14px" />
          <Skeleton width="90%" height="36px" />
        </div>
      </div>
    </div>
  );
}
