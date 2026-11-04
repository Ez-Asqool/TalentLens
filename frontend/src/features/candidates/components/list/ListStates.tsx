"use client";

import {
  ArrowLeft,
  Check,
  CirclePause,
  Copy,
  Inbox,
  RefreshCw,
  SearchX,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { LoadingTitle } from "@/components/PageHeader";
import { useHideShellPlace } from "@/components/ShellContext";
import { Skeleton } from "@/components/Skeleton";
import { useShowToast } from "@/components/ToastStack";
import { candidatesText } from "@/lib/countText";
import { publicLinkFor } from "@/lib/publicLink";
import type { ScreenLayout } from "@/lib/useScreenLayout";
import type { RoleContext } from "../../types";
import { ListHeader } from "./ListHeader";
import styles from "./CandidateList.module.css";

// The list's states (docs/design/Candidate List.dc.html). Each page state has exactly one h1
// (UI-B10): the Page Header's, the hidden busy h1 while loading, or the Not found card's.

// How long the button says "Copied", from the Spec 4 design. A value of this component only.
const COPIED_VISIBLE_MILLISECONDS = 2000;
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

type ListStateCardProps = {
  icon: LucideIcon;
  tone: "error" | "accent" | "muted";
  title: string;
  description: string;
  // The Not found page has no Page Header, so the card's title is its h1 (UI-B10).
  isPageHeading?: boolean;
  isAlert?: boolean;
  // A short brass hairline under the icon, as the empty state shows.
  showRule?: boolean;
  children: ReactNode;
};

// The design's state card: a white card with the icon tile, the title, the text, and one action.
// A local copy in the role page's style (as RolePageStates.tsx); shared StateBlock is unchanged.
function ListStateCard({
  icon: Icon,
  tone,
  title,
  description,
  isPageHeading = false,
  isAlert = false,
  showRule = false,
  children,
}: ListStateCardProps) {
  const Heading = isPageHeading ? "h1" : "h2";
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.stateCard}`}>
      <span className={`${styles.stateTile} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={24} />
      </span>
      {showRule && <span aria-hidden="true" className={styles.stateRule} />}
      <Heading className={isPageHeading ? styles.statePageTitle : styles.stateTitle}>{title}</Heading>
      <p className={styles.stateDescription}>{description}</p>
      <div className={styles.stateAction}>{children}</div>
    </section>
  );
}

// "Candidates couldn’t be loaded": the Page Header stays, without the role title when it is not
// known. The error page marks nothing in the sidebar (UI-B5).
export function ListLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <>
      <ListHeader />
      <ListStateCard
        icon={TriangleAlert}
        tone="error"
        title="Candidates couldn’t be loaded"
        description="The connection was interrupted before the list arrived. Nothing has been lost."
        isAlert
      >
        <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
          Retry
        </Button>
      </ListStateCard>
    </>
  );
}

// "Role not found" (S1-B6, S4-AC8): a card with its own h1 and no Page Header (design).
export function ListRoleNotFound() {
  useHideShellPlace();
  return (
    <ListStateCard
      icon={SearchX}
      tone="accent"
      title="Role not found"
      description="This role doesn’t exist, or you don’t have access to it."
      isPageHeading
    >
      <Button variant="secondary" icon={ArrowLeft} href="/roles" hasTabletTouchTarget>
        Back to roles
      </Button>
    </ListStateCard>
  );
}

// "No candidates yet" (S4-E1, S4-AC14): the public link to share, or, when applications are off,
// the way to the role page instead of a link nobody can use.
export function EmptyList({ role }: { role: RoleContext }) {
  if (!role.acceptingApplications) {
    return (
      <ListStateCard
        icon={Inbox}
        tone="muted"
        title="No candidates yet"
        description="Applications are turned off for this role, so no one can apply. Turn them on from the role page to start receiving candidates."
        showRule
      >
        <Button variant="secondary" icon={CirclePause} href={`/roles/${role.id}`} hasTabletTouchTarget>
          Go to role page
        </Button>
      </ListStateCard>
    );
  }
  return (
    <ListStateCard
      icon={Inbox}
      tone="muted"
      title="No candidates yet"
      description="Share the public link to start receiving applications. Each candidate appears here as soon as they apply."
      showRule
    >
      <PublicLinkCopy token={role.publicToken} />
    </ListStateCard>
  );
}

function PublicLinkCopy({ token }: { token: string }) {
  const showToast = useShowToast();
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

// "No candidates match" (S4-E14, S4-AC23): distinct from the empty role.
export function NoMatches({ totalCount, onClear }: { totalCount: number; onClear: () => void }) {
  return (
    <ListStateCard
      icon={SearchX}
      tone="muted"
      title="No candidates match"
      description={`None of the ${candidatesText(totalCount)} match these filters. Try wider ranges, or clear the filters.`}
    >
      <Button variant="secondary" onClick={onClear} hasTabletTouchTarget>
        Clear filters
      </Button>
    </ListStateCard>
  );
}
