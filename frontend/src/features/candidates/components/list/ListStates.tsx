"use client";

import { ArrowLeft, Check, CirclePause, Copy, Inbox, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { useToast } from "@/components/Toast";
import { publicLinkFor } from "@/lib/publicLink";
import { candidatesText } from "../../labels";
import type { RoleContext } from "../../types";
import styles from "./CandidateList.module.css";

// How long the button says "Copied", from the Spec 4 design. A value of this component only.
const COPIED_VISIBLE_MILLISECONDS = 2000;
const SKELETON_ROWS = 6;
const PUBLIC_LINK_ID = "candidates-public-link";

// "Loading": skeleton rows in the shape of the list; announced once for screen readers.
export function ListSkeleton() {
  return (
    <div className={styles.loaded}>
      <p role="status" className="visually-hidden">
        Loading candidates
      </p>
      <div aria-hidden="true" className={styles.header}>
        <Skeleton width="96px" height="12px" />
        <Skeleton width="min(360px, 100%)" height="40px" />
        <Skeleton width="110px" height="12px" />
      </div>
      <div aria-hidden="true" className={styles.tableCard}>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className={styles.skeletonRow}>
            <Skeleton width="min(220px, 60%)" height="16px" />
            <Skeleton width="88px" height="22px" />
            <Skeleton width="40px" height="16px" />
            <Skeleton width="120px" height="22px" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="Candidates couldn’t be loaded"
      description="The connection was interrupted before the list arrived. Nothing has been lost."
      isAlert
    >
      <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Retry
      </Button>
    </StateBlock>
  );
}

// A missing role and someone else's role look the same (S1-B6, S4-B11).
export function ListRoleNotFound() {
  return (
    <StateBlock
      icon={SearchX}
      tone="muted"
      title="Role not found"
      description="This role doesn’t exist, or you don’t have access to it."
      showRule
      isPageHeading
      isPlain
    >
      <Button variant="primary" icon={ArrowLeft} href="/roles" hasTabletTouchTarget>
        Back to roles
      </Button>
    </StateBlock>
  );
}

// "No candidates yet" (S4-E1, S4-AC14): the public link to share, or, when applications are off,
// the way to the role page instead of a link nobody can use.
export function EmptyList({ role }: { role: RoleContext }) {
  if (!role.acceptingApplications) {
    return (
      <StateBlock
        icon={Inbox}
        tone="muted"
        title="No candidates yet"
        description="Applications are turned off for this role, so no one can apply. Turn them on from the role page to start receiving candidates."
        showRule
      >
        <Button variant="secondary" icon={CirclePause} href={`/roles/${role.id}`} hasTabletTouchTarget>
          Go to role page
        </Button>
      </StateBlock>
    );
  }
  return (
    <StateBlock
      icon={Inbox}
      tone="muted"
      title="No candidates yet"
      description="Share the public link to start receiving applications. Each candidate appears here as soon as they apply."
      showRule
    >
      <PublicLinkCopy token={role.publicToken} />
    </StateBlock>
  );
}

function PublicLinkCopy({ token }: { token: string }) {
  const showToast = useToast();
  const [isCopied, setIsCopied] = useState(false);
  const link = publicLinkFor(token);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_VISIBLE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setIsCopied(true);
      showToast({ title: "Link copied", body: "The link is on your clipboard." });
    } catch {
      // Blocked by the browser (permissions, insecure page): the role page's approved copy.
      showToast({ title: "Couldn’t copy the link", body: "Select the link and copy it.", icon: TriangleAlert, tone: "muted" });
    }
  }

  return (
    <div className={styles.linkRow}>
      <span id={PUBLIC_LINK_ID} className={styles.link}>
        {link}
      </span>
      <Button variant="primary" icon={isCopied ? Check : Copy} onClick={copy} describedById={PUBLIC_LINK_ID} isSmall hasTabletTouchTarget>
        {isCopied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

// "No candidates match" (S4-E14, S4-AC23): distinct from the empty role.
export function NoMatches({ totalCount, onClear }: { totalCount: number; onClear: () => void }) {
  return (
    <StateBlock
      icon={SearchX}
      tone="muted"
      title="No candidates match"
      description={`None of the ${candidatesText(totalCount)} match these filters. Try wider ranges, or clear the filters.`}
    >
      <Button variant="secondary" onClick={onClear} hasTabletTouchTarget>
        Clear filters
      </Button>
    </StateBlock>
  );
}
