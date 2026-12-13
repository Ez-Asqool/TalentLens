"use client";

import { Check, CirclePause, Copy, Inbox, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { LoadingTitle } from "@/components/PageHeader";
import { useHideShellPlace } from "@/components/ShellContext";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { useShowToast } from "@/components/ToastStack";
import { COPIED_FEEDBACK_MILLISECONDS } from "@/lib/constants";
import { candidatesText } from "@/lib/countText";
import { publicLinkFor } from "@/lib/publicLink";
import type { ScreenLayout } from "@/lib/useScreenLayout";
import type { RoleContext } from "../../types";
import { ListHeader } from "./ListHeader";
import styles from "./CandidateList.module.css";

// The list's states (docs/design/Candidate List.dc.html). Each page state has exactly one h1
// (UI-B10): the Page Header's, the hidden busy h1 while loading, or the shared RoleNotFound's.

const SKELETON_ROWS = 6;
const PUBLIC_LINK_ID = "candidates-public-link";

// The bars of one skeleton row per layout, in the shape of the row (design values).
const SKELETON_BARS: Record<ScreenLayout, { width: string; height: string }[]> = {
  desktop: [
    { width: "auto", height: "var(--tl-space-3_5)" },
    { width: "var(--tl-space-12)", height: "var(--tl-space-1_5)" },
    { width: "calc(var(--tl-space-10) + var(--tl-space-1))", height: "calc(var(--tl-space-2_5) + var(--tl-space-0_25))" },
    { width: "var(--tl-space-5)", height: "var(--tl-space-2)" },
    { width: "calc(var(--tl-space-12) + var(--tl-space-3))", height: "calc(var(--tl-space-2_5) + var(--tl-space-0_25))" },
    { width: "calc(var(--tl-space-12) + var(--tl-space-5) + var(--tl-space-0_5))", height: "var(--tl-space-1_5)" },
  ],
  tablet: [
    { width: "auto", height: "var(--tl-space-3_5)" },
    { width: "calc(var(--tl-space-10) + var(--tl-space-1))", height: "calc(var(--tl-space-2_5) + var(--tl-space-0_25))" },
    { width: "var(--tl-space-5)", height: "var(--tl-space-2)" },
    { width: "calc(var(--tl-space-12) + var(--tl-space-3))", height: "calc(var(--tl-space-2_5) + var(--tl-space-0_25))" },
    { width: "calc(var(--tl-space-12) + var(--tl-space-1_5) + var(--tl-space-0_25))", height: "var(--tl-space-1_5)" },
  ],
  mobile: [
    { width: "55%", height: "var(--tl-space-1_75)" },
    { width: "75%", height: "var(--tl-space-1_5)" },
    { width: "40%", height: "var(--tl-space-1_5)" },
  ],
};

// "Loading": the hidden busy h1 (UI-B10, not the design's visible title), then skeletons in the
// shape of the header and the rows.
export function ListSkeleton({ layout }: { layout: ScreenLayout }) {
  return (
    <>
      <LoadingTitle>Loading candidates</LoadingTitle>
      <div aria-hidden="true" className={styles.header}>
        <Skeleton width="calc(var(--tl-space-12) * 2)" height="var(--tl-space-1_5)" />
        <Skeleton width="min(calc(var(--tl-space-12) * 3), 100%)" height="var(--tl-space-5)" />
        <Skeleton width="calc(var(--tl-space-12) + var(--tl-space-1_75))" height="var(--tl-space-1_5)" />
      </div>
      <div aria-hidden="true" className={styles.skeletonCard}>
        {layout !== "mobile" && <div className={styles.skeletonHead} />}
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className={styles.skeletonRow}>
            {SKELETON_BARS[layout].map((bar, barIndex) => (
              <Skeleton key={barIndex} width={bar.width} height={bar.height} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

// "Candidates couldn’t be loaded": the Page Header stays, without the role title when it is not
// known, so an area-level block (D-87). The error page marks nothing in the sidebar (UI-B5).
// "Role not found" is the shared RoleNotFound.
export function ListLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <>
      <ListHeader />
      <StateBlock
        level="area"
        icon={TriangleAlert}
        tone="error"
        title="Candidates couldn’t be loaded"
        description="The connection was interrupted before the list arrived. Nothing has been lost."
        isAlert
        action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
      />
    </>
  );
}

// "No candidates yet" (S4-E1, S4-AC14): the public link to share, or, when applications are off,
// the way to the role page instead of a link nobody can use.
export function EmptyList({ role }: { role: RoleContext }) {
  if (!role.acceptingApplications) {
    return (
      <StateBlock
        level="area"
        icon={Inbox}
        tone="muted"
        title="No candidates yet"
        description="Applications are turned off for this role, so no one can apply. Turn them on from the role page to start receiving candidates."
        action={{ label: "Go to role page", icon: CirclePause, href: `/roles/${role.id}` }}
      />
    );
  }
  return (
    <StateBlock
      level="area"
      icon={Inbox}
      tone="muted"
      title="No candidates yet"
      description="Share the public link to start receiving applications. Each candidate appears here as soon as they apply."
    >
      <PublicLinkCopy token={role.publicToken} />
    </StateBlock>
  );
}

function PublicLinkCopy({ token }: { token: string }) {
  const showToast = useShowToast();
  const [isCopied, setIsCopied] = useState(false);
  const link = publicLinkFor(token);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setIsCopied(true);
      showToast({ kind: "success", title: "Link copied", body: "The link is on your clipboard." });
    } catch {
      // Blocked by the browser (permissions, insecure page): the role page's approved copy.
      showToast({ kind: "error", title: "Couldn’t copy the link", body: "Select the link and copy it." });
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

// "No candidates match" (S4-E14, S4-AC23): distinct from the empty role. Clear filters is
// Secondary because the filter row above already shows it (D-87).
export function NoMatches({ totalCount, onClear }: { totalCount: number; onClear: () => void }) {
  return (
    <StateBlock
      level="area"
      icon={SearchX}
      tone="muted"
      title="No candidates match"
      description={`None of the ${candidatesText(totalCount)} match these filters. Try wider ranges, or clear the filters.`}
      action={{ label: "Clear filters", variant: "secondary", onClick: onClear }}
    />
  );
}
