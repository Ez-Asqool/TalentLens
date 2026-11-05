"use client";

import { ArrowLeft, RefreshCw, SearchX, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import { useHideShellPlace } from "@/components/ShellContext";
import { historyHref } from "../addresses";
import styles from "./HistoryStates.module.css";

// The state cards of the History pages (docs/design/History Versions.dc.html, Version
// Details.dc.html). Each page state has exactly one h1 (UI-B10): the Page Header's, the hidden
// busy h1 while loading, or the card's own h1 when the card is the page's only content.

type HeadingLevel = 1 | 2 | 3;

type HistoryStateCardProps = {
  icon: LucideIcon;
  tone: "error" | "accent" | "muted";
  title: string;
  description?: string;
  // 1 when the card is the page's only content, 2 under the Page Header, 3 inside a section.
  headingLevel: HeadingLevel;
  isAlert?: boolean;
  // A short brass hairline under the icon, as the empty state shows.
  showRule?: boolean;
  children?: ReactNode;
};

// The design's state card: a white card with the icon tile, the title, the text, and one action.
// A local copy of the candidate list's ListStateCard; the shared StateBlock is unchanged.
export function HistoryStateCard({
  icon: Icon,
  tone,
  title,
  description,
  headingLevel,
  isAlert = false,
  showRule = false,
  children,
}: HistoryStateCardProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.stateCard}`}>
      <span className={`${styles.stateTile} ${styles[tone]}`}>
        <Icon aria-hidden="true" size={24} />
      </span>
      {showRule && <span aria-hidden="true" className={styles.stateRule} />}
      <Heading className={headingLevel === 1 ? styles.statePageTitle : styles.stateTitle}>{title}</Heading>
      {description && <p className={styles.stateDescription}>{description}</p>}
      {children && <div className={styles.stateAction}>{children}</div>}
    </section>
  );
}

export function RetryButton({ onRetry }: { onRetry: () => void }) {
  return (
    <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
      Retry
    </Button>
  );
}

// "Role not found" (S6-B15): a missing role and someone else's look the same (S1-B6). The error
// and not-found pages mark nothing in the sidebar (UI-B5).
export function HistoryRoleNotFound() {
  useHideShellPlace();
  return (
    <HistoryStateCard
      icon={SearchX}
      tone="accent"
      title="Role not found"
      description="This role doesn’t exist, or you don’t have access to it."
      headingLevel={1}
    >
      <Button variant="secondary" icon={ArrowLeft} href="/roles" hasTabletTouchTarget>
        Back to roles
      </Button>
    </HistoryStateCard>
  );
}

// "Version not found" (S6-E9, design frame "Version details · Version not found"): the role is the
// user's but the version is not there, or the address names no version. The button inside the
// card is kept by UI-B6.
export function VersionNotFound({ roleId }: { roleId: string }) {
  useHideShellPlace();
  return (
    <HistoryStateCard
      icon={SearchX}
      tone="accent"
      title="Version not found"
      description="This version doesn’t exist, or you don’t have access to this role."
      headingLevel={1}
    >
      <Button variant="secondary" icon={ArrowLeft} href={historyHref(roleId)} hasTabletTouchTarget>
        Back to history
      </Button>
    </HistoryStateCard>
  );
}

// "History couldn’t be loaded" (S6-E14): under the Page Header, so its title is an h2.
export function VersionsLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <HistoryStateCard
      icon={TriangleAlert}
      tone="error"
      title="History couldn’t be loaded"
      description="The connection was interrupted before the versions arrived. Nothing has been lost."
      headingLevel={2}
      isAlert
    >
      <RetryButton onRetry={onRetry} />
    </HistoryStateCard>
  );
}

// The version itself failed (S6-E15): the card is the page's only content, so its title is the
// h1. The copy is the spec's ("Version couldn’t be loaded" with Retry), not the design's "This
// version couldn’t be loaded" with "Try again" (owner decision).
export function VersionLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <HistoryStateCard
      icon={TriangleAlert}
      tone="error"
      title="Version couldn’t be loaded"
      description="The connection was interrupted before the version arrived. Nothing has been lost."
      headingLevel={1}
      isAlert
    >
      <RetryButton onRetry={onRetry} />
    </HistoryStateCard>
  );
}
