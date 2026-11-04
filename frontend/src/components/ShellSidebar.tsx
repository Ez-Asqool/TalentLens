"use client";

import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  LayoutDashboard,
  Plus,
  RefreshCw,
  RotateCcwClock,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";
import { MAX_ROLES_PER_USER, SIDEBAR_MAX_VERSIONS } from "@/lib/constants";
import {
  CANDIDATES_ITEM,
  HISTORY_ITEM,
  NEW_ROLE_ITEM,
  ROLES_ITEM,
  roleItemKey,
  versionItemKey,
  type CurrentMark,
  type ShellItemKey,
} from "./shellCurrentPlace";
import type { ShellRole, ShellRoles, ShellVersion } from "./shellTypes";
import styles from "./ShellSidebar.module.css";

type ShellSidebarProps = {
  roles: ShellRoles;
  openRoleId: string | null;
  versions: ShellVersion[];
  // False on the rail: labels fade out and the versions are not listed.
  isLabelled: boolean;
  isPhone: boolean;
  currentMark: CurrentMark | null;
  onRetry: () => void;
  // A link was chosen: the drawer closes, the peek folds back.
  onChoice: () => void;
  onCloseDrawer: () => void;
};

// isLabelled at the time it was shown: a tooltip never outlives an open or close of the sidebar.
type Tooltip = { text: string; top: number; isLabelled: boolean };

const LIMIT_NOTE_ID = "sidebar-roles-limit";

// S2-B21, D-67: the number comes from the constant.
export const ROLES_LIMIT_TEXT = `You’re using all ${MAX_ROLES_PER_USER} roles. Delete a role to make room for a new one.`;

// "Senior Backend Engineer" gives "SB"; commas count as spaces ("Engineering Manager, Platform").
export function roleMonogram(title: string): string {
  return title
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
}

function currentValueOf(mark: CurrentMark | null, key: ShellItemKey): "page" | "true" | undefined {
  return mark?.key === key ? mark.value : undefined;
}

// The sidebar's list: Roles, the roles with the open one's pages, then the pinned meter and
// New role (UI-B2, App Shell.dc.html). Hidden text keeps every name readable on the rail.
export function ShellSidebar(props: ShellSidebarProps) {
  const { roles, isLabelled, isPhone, currentMark, onCloseDrawer } = props;
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const roleCount = roles.kind === "loaded" ? roles.roles.length : 0;
  const isAtLimit = roles.kind === "loaded" && roleCount >= MAX_ROLES_PER_USER;

  // The rail shows a tooltip with the full name; expanded rows only when the title is cut.
  const showTooltip = useCallback(
    (element: HTMLElement, text: string) => {
      const label = element.querySelector<HTMLElement>("[data-label]");
      const isCut = label !== null && label.scrollWidth > label.clientWidth;
      const root = rootRef.current;
      if (isPhone || !root || (isLabelled && !isCut)) return;
      const rowBox = element.getBoundingClientRect();
      setTooltip({ text, top: rowBox.top - root.getBoundingClientRect().top + rowBox.height / 2, isLabelled });
    },
    [isLabelled, isPhone],
  );
  const hideTooltip = useCallback(() => setTooltip(null), []);
  const rowEvents = (text: string) => ({
    onMouseEnter: (event: MouseEvent<HTMLElement>) => showTooltip(event.currentTarget, text),
    onFocus: (event: FocusEvent<HTMLElement>) => showTooltip(event.currentTarget, text),
    onMouseLeave: hideTooltip,
    onBlur: hideTooltip,
  });

  const shownTooltip = tooltip !== null && tooltip.isLabelled === isLabelled && !isPhone ? tooltip : null;

  return (
    <div ref={rootRef} className={styles.sidebar} data-labelled={isLabelled || undefined} data-phone={isPhone || undefined}>
      <div className={styles.workspace}>
        <Briefcase aria-hidden="true" size={18} className={styles.workspaceIcon} />
        <span className={styles.workspaceLabel}>Workspace</span>
        {isPhone && (
          <button type="button" onClick={onCloseDrawer} aria-label="Close navigation" className={styles.closeButton}>
            <X aria-hidden="true" size={18} />
          </button>
        )}
      </div>

      <ScrollArea onScroll={hideTooltip}>
        <ul className={styles.list}>
          <li>
            <SidebarLink
              href="/roles"
              current={currentValueOf(currentMark, ROLES_ITEM)}
              icon={LayoutDashboard}
              label="Roles"
              isTop
              onChoice={props.onChoice}
              events={rowEvents("Roles")}
            />
          </li>
          <RoleRows {...props} rowEvents={rowEvents} />
        </ul>
      </ScrollArea>

      <div className={styles.footer}>
        <span aria-hidden="true" className={styles.divider} />
        {roles.kind === "loaded" && <RolesMeter count={roleCount} />}
        <SidebarLink
          href="/roles/new"
          current={currentValueOf(currentMark, NEW_ROLE_ITEM)}
          icon={Plus}
          label="New role"
          isNewRole
          isDisabled={isAtLimit}
          describedBy={isAtLimit ? LIMIT_NOTE_ID : undefined}
          onChoice={props.onChoice}
          events={rowEvents(isAtLimit ? `New role · ${ROLES_LIMIT_TEXT}` : "New role")}
        />
        {isAtLimit && (
          <span id={LIMIT_NOTE_ID} className={styles.note}>
            {ROLES_LIMIT_TEXT}
          </span>
        )}
      </div>

      {shownTooltip && (
        <span aria-hidden="true" className={styles.tooltip} style={{ top: shownTooltip.top }}>
          {shownTooltip.text}
        </span>
      )}
    </div>
  );
}

type RowEvents = (text: string) => {
  onMouseEnter: (event: MouseEvent<HTMLElement>) => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onMouseLeave: () => void;
  onBlur: () => void;
};

function RoleRows({ roles, onRetry, isLabelled, rowEvents, ...rest }: ShellSidebarProps & { rowEvents: RowEvents }) {
  if (roles.kind === "loading") return <SkeletonRows />;
  if (roles.kind === "error") {
    return (
      <li>
        <RolesError isLabelled={isLabelled} onRetry={onRetry} events={rowEvents("Roles couldn’t be loaded · Try again")} />
      </li>
    );
  }
  return roles.roles.map((role) => (
    <li key={role.id}>
      <RoleLink role={role} {...rest} rowEvents={rowEvents} />
      {role.id === rest.openRoleId && (
        <OpenRolePages roleId={role.id} isLabelled={isLabelled} {...rest} rowEvents={rowEvents} />
      )}
    </li>
  ));
}

type RowProps = {
  currentMark: CurrentMark | null;
  onChoice: () => void;
  rowEvents: RowEvents;
};

function RoleLink({ role, currentMark, onChoice, rowEvents, openRoleId }: RowProps & { role: ShellRole; openRoleId: string | null }) {
  const key = roleItemKey(role.id);
  const current = currentValueOf(currentMark, key);
  const isOpen = role.id === openRoleId;
  return (
    <Link
      href={`/roles/${role.id}`}
      aria-current={current}
      data-active={current !== undefined || undefined}
      data-open={isOpen || undefined}
      onClick={onChoice}
      className={`${styles.row} ${styles.roleRow}`}
      {...rowEvents(`${role.title} · ${role.statusWord}`)}
    >
      <span aria-hidden="true" className={styles.lead}>
        <span className={styles.monogram}>
          {roleMonogram(role.title)}
          <span className={styles.railBadge}>
            <StatusMark mark={role.mark} />
          </span>
        </span>
      </span>
      <span className={styles.labelGroup}>
        <span data-label className={styles.label}>
          {role.title}
        </span>
        <span aria-hidden="true" className={styles.trailingMark}>
          <StatusMark mark={role.mark} />
        </span>
      </span>
      <span className="visually-hidden">, {role.statusWord}</span>
    </Link>
  );
}

function StatusMark({ mark }: { mark: ShellRole["mark"] }) {
  return <span data-testid={`status-mark-${mark}`} className={`${styles.statusMark} ${styles[mark]}`} />;
}

type OpenRolePagesProps = RowProps & {
  roleId: string;
  versions: ShellVersion[];
  isLabelled: boolean;
};

// Candidates, History, and on the expanded sidebar the newest versions (UI-B2).
function OpenRolePages({ roleId, versions, isLabelled, currentMark, onChoice, rowEvents }: OpenRolePagesProps) {
  const listed = isLabelled ? versions.slice(0, SIDEBAR_MAX_VERSIONS) : [];
  const hasMore = isLabelled && versions.length > SIDEBAR_MAX_VERSIONS;
  const historyHref = `/roles/${roleId}/history`;
  return (
    <ul className={styles.subList}>
      <li>
        <SidebarLink
          href={`/roles/${roleId}/candidates`}
          current={currentValueOf(currentMark, CANDIDATES_ITEM)}
          icon={Users}
          label="Candidates"
          isSubPage
          onChoice={onChoice}
          events={rowEvents("Candidates")}
        />
      </li>
      <li>
        <SidebarLink
          href={historyHref}
          current={currentValueOf(currentMark, HISTORY_ITEM)}
          icon={RotateCcwClock}
          label="History"
          isSubPage
          isLineEnd={listed.length === 0}
          onChoice={onChoice}
          events={rowEvents("History")}
        />
      </li>
      {listed.map((version, position) => (
        <li key={version.versionNumber}>
          <VersionLink
            href={`${historyHref}/${version.versionNumber}`}
            label={`Version ${version.versionNumber}`}
            current={currentValueOf(currentMark, versionItemKey(version.versionNumber))}
            isCurrentVersion={version.isCurrent}
            isLineEnd={!hasMore && position === listed.length - 1}
            onChoice={onChoice}
          />
        </li>
      ))}
      {hasMore && (
        <li>
          <VersionLink href={historyHref} label="All versions" isAllVersions isLineEnd onChoice={onChoice} />
        </li>
      )}
    </ul>
  );
}

type VersionLinkProps = {
  href: string;
  label: string;
  current?: "page" | "true";
  isCurrentVersion?: boolean;
  isAllVersions?: boolean;
  isLineEnd: boolean;
  onChoice: () => void;
};

function VersionLink({ href, label, current, isCurrentVersion, isAllVersions, isLineEnd, onChoice }: VersionLinkProps) {
  return (
    <Link
      href={href}
      aria-current={current}
      data-active={current !== undefined || undefined}
      data-line-end={isLineEnd || undefined}
      onClick={onChoice}
      className={`${styles.row} ${styles.versionRow}`}
    >
      <span aria-hidden="true" className={`${styles.lead} ${styles.treeLine}`}>
        {!isAllVersions && <span className={styles.node} />}
      </span>
      <span className={styles.labelGroup}>
        <span data-label className={styles.label}>
          {label}
        </span>
        {isCurrentVersion && <span className={styles.currentPill}>Current</span>}
        {isAllVersions && <ArrowRight aria-hidden="true" size={14} className={styles.arrow} />}
      </span>
    </Link>
  );
}

type SidebarLinkProps = {
  href: string;
  current: "page" | "true" | undefined;
  icon: LucideIcon;
  label: string;
  isTop?: boolean;
  isSubPage?: boolean;
  isLineEnd?: boolean;
  isNewRole?: boolean;
  isDisabled?: boolean;
  describedBy?: string;
  onChoice: () => void;
  events: ReturnType<RowEvents>;
};

// Roles, Candidates, History, and New role. A disabled New role stays focusable so its reason
// is read (aria-describedby), and a click does nothing (S2-B21).
function SidebarLink({ href, current, icon: Icon, label, isTop, isSubPage, isLineEnd, isNewRole, isDisabled, describedBy, onChoice, events }: SidebarLinkProps) {
  const kind = isSubPage ? styles.subRow : isNewRole ? styles.newRoleRow : styles.topRow;
  const iconSize = isTop ? 18 : 16;
  return (
    <Link
      href={href}
      aria-current={current}
      aria-disabled={isDisabled || undefined}
      aria-describedby={describedBy}
      data-active={current !== undefined || undefined}
      data-line-end={isLineEnd || undefined}
      onClick={(event) => {
        if (isDisabled) {
          event.preventDefault();
          return;
        }
        onChoice();
      }}
      className={`${styles.row} ${kind}`}
      {...events}
    >
      <span aria-hidden="true" className={`${styles.lead} ${isSubPage ? styles.treeLine : ""}`}>
        <span className={styles.iconTile}>
          <Icon size={iconSize} />
        </span>
      </span>
      <span className={styles.labelGroup}>
        <span data-label className={styles.label}>
          {label}
        </span>
      </span>
    </Link>
  );
}

function SkeletonRows() {
  return (
    <>
      <li className="visually-hidden">Loading roles</li>
      {["62%", "48%", "56%", "40%"].map((width) => (
        <li key={width} aria-hidden="true" className={styles.skeletonRow}>
          <span className={styles.lead}>
            <span className={`tl-skeleton ${styles.skeletonTile}`} />
          </span>
          <span className={`tl-skeleton ${styles.skeletonText}`} style={{ width }} />
        </li>
      ))}
    </>
  );
}

function RolesError({ isLabelled, onRetry, events }: { isLabelled: boolean; onRetry: () => void; events: ReturnType<RowEvents> }) {
  if (!isLabelled) {
    return (
      <button type="button" onClick={onRetry} aria-label="Roles couldn’t be loaded. Try again" className={styles.railError} {...events}>
        <RefreshCw aria-hidden="true" size={18} />
      </button>
    );
  }
  return (
    <div role="alert" className={styles.errorBox}>
      <span className={styles.errorText}>
        <TriangleAlert aria-hidden="true" size={16} />
        Roles couldn’t be loaded
      </span>
      <button type="button" onClick={onRetry} className={styles.retryButton}>
        <RefreshCw aria-hidden="true" size={14} />
        Try again
      </button>
    </div>
  );
}

// "{n} of {max} roles" with one tick per role (UI-B2).
function RolesMeter({ count }: { count: number }) {
  return (
    <div className={styles.meter}>
      <span aria-hidden="true" className={styles.ticks}>
        {Array.from({ length: MAX_ROLES_PER_USER }, (_, position) => (
          <span key={position} data-filled={position < count || undefined} className={styles.tick} />
        ))}
      </span>
      <span className={styles.meterLabel}>
        {count} of {MAX_ROLES_PER_USER} roles
      </span>
    </div>
  );
}

// The list scrolls inside the fixed-height card, with soft fades at an edge that has more.
function ScrollArea({ onScroll, children }: { onScroll: () => void; children: ReactNode }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [fades, setFades] = useState({ top: false, bottom: false });

  const measure = useCallback(() => {
    const area = areaRef.current;
    if (!area) return;
    const top = area.scrollTop > 2;
    const bottom = area.scrollTop + area.clientHeight < area.scrollHeight - 2;
    setFades((current) => (current.top === top && current.bottom === bottom ? current : { top, bottom }));
  }, []);

  // After every render: a role opened or the list loaded can change what is hidden.
  useEffect(() => measure());

  useEffect(() => {
    if (typeof ResizeObserver !== "function" || !areaRef.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(areaRef.current);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <div
      ref={areaRef}
      onScroll={() => {
        onScroll();
        measure();
      }}
      data-fade-top={fades.top || undefined}
      data-fade-bottom={fades.bottom || undefined}
      className={styles.scrollArea}
    >
      {children}
    </div>
  );
}
