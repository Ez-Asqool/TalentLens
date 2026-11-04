"use client";

import { ChevronLeft, Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { SIDEBAR_MAX_VERSIONS } from "@/lib/constants";
import { useScreenLayout } from "@/lib/useScreenLayout";
import { HeaderBrandLink } from "./BrandLockup";
import { ShellAccountMenu } from "./ShellAccountMenu";
import { ShellContext, type ShellActions } from "./ShellContext";
import { currentMarkFor, openRoleIdFrom } from "./shellCurrentPlace";
import { ShellSidebar } from "./ShellSidebar";
import type { ShellAccount, ShellRoles, ShellVersion } from "./shellTypes";
import { readSidebarState, writeSidebarState, type SidebarState } from "./sidebarStorage";
import { useSidebarPeek } from "./useSidebarPeek";
import styles from "./AppShell.module.css";

type AppShellProps = {
  account: ShellAccount;
  roles: ShellRoles;
  // The open role's versions, newest first (empty while loading or when they failed).
  versions: ShellVersion[];
  onRetryRoles: () => void;
  // Reloads the roles and versions; pages reach it through useShellRefresh().
  onRefresh: () => void;
  children: ReactNode;
};

const NAV_ID = "shell-navigation";
const DRAWER_FOCUSABLE = "a[href], button:not([disabled])";

// The drawer of tablet and phone: closed on every start and on every change of layout (UI-B3).
function useDrawer(layout: string) {
  const [isOpen, setIsOpen] = useState(false);
  const [openedInLayout, setOpenedInLayout] = useState(layout);
  if (openedInLayout !== layout) {
    setOpenedInLayout(layout);
    setIsOpen(false);
  }
  return [isOpen && layout !== "desktop", setIsOpen] as const;
}

// Moves focus into the drawer when it opens, and back to the button that opened it when it
// closes (UI-B3, UI-AC4).
function useDrawerFocus(isDrawerOpen: boolean, navRef: RefObject<HTMLElement | null>, openerRef: RefObject<HTMLElement | null>) {
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isDrawerOpen) navRef.current?.querySelector<HTMLElement>(DRAWER_FOCUSABLE)?.focus();
    else if (wasOpen.current) openerRef.current?.focus();
    wasOpen.current = isDrawerOpen;
  }, [isDrawerOpen, navRef, openerRef]);
}

// Tab and Shift+Tab stay inside an open drawer.
function keepFocusInside(event: KeyboardEvent<HTMLElement>) {
  const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(DRAWER_FOCUSABLE));
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

// The app shell of every signed-in recruiter page (UI-B1 to UI-B7, D-71, App Shell.dc.html):
// the full-width header, the floating sidebar (expanded, rail, peek), the tablet and phone
// drawer, and the content. It only draws what (recruiter)/layout.tsx gives it.
export function AppShell({ account, roles, versions, onRetryRoles, onRefresh, children }: AppShellProps) {
  const pathname = usePathname();
  const layout = useScreenLayout();
  const isDesktop = layout === "desktop";
  const isPhone = layout === "mobile";

  // The shell first renders on the client, after the session check, so storage can be read here.
  const [desktopState, setDesktopState] = useState<SidebarState>(readSidebarState);
  const [isDrawerOpen, setIsDrawerOpen] = useDrawer(layout);
  const [hiddenPlaceCount, setHiddenPlaceCount] = useState(0);

  const isRail = isDesktop ? desktopState === "collapsed" : layout === "tablet" && !isDrawerOpen;
  const peek = useSidebarPeek(isRail);
  const isPinnedOpen = isDesktop ? desktopState === "expanded" : isDrawerOpen;
  const isOpen = isPinnedOpen || peek.isPeeking;
  const isLabelled = isPhone || isOpen;

  const navRef = useRef<HTMLElement>(null);
  const edgeButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerOpenerRef = useRef<HTMLElement | null>(null);
  useDrawerFocus(isDrawerOpen, navRef, drawerOpenerRef);

  const hidePlace = useCallback(() => {
    setHiddenPlaceCount((count) => count + 1);
    return () => setHiddenPlaceCount((count) => count - 1);
  }, []);
  const shellActions = useMemo<ShellActions>(
    () => ({ refresh: onRefresh, hidePlace, fullName: account.fullName }),
    [onRefresh, hidePlace, account.fullName],
  );

  const listedVersionNumbers = isLabelled
    ? versions.slice(0, SIDEBAR_MAX_VERSIONS).map((version) => version.versionNumber)
    : [];
  const currentMark = hiddenPlaceCount > 0 ? null : currentMarkFor(pathname, listedVersionNumbers);

  function toggleFromEdge() {
    if (isDesktop) {
      const next: SidebarState = desktopState === "expanded" ? "collapsed" : "expanded";
      setDesktopState(next);
      writeSidebarState(next);
      return;
    }
    drawerOpenerRef.current = edgeButtonRef.current;
    setIsDrawerOpen(!isDrawerOpen);
  }

  function toggleFromMenuButton() {
    drawerOpenerRef.current = menuButtonRef.current;
    setIsDrawerOpen(!isDrawerOpen);
  }

  function handleChoice() {
    if (isDrawerOpen) setIsDrawerOpen(false);
    else if (peek.isPeeking) peek.closeAfterChoice();
  }

  function handleNavKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!isDrawerOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setIsDrawerOpen(false);
    } else if (event.key === "Tab") {
      keepFocusInside(event);
    }
  }

  const edgeLabel = isPinnedOpen ? "Collapse sidebar" : "Expand sidebar";
  const navigationLabel = isDrawerOpen ? "Close navigation" : "Open navigation";

  return (
    <ShellContext.Provider value={shellActions}>
      <div className={styles.shell} data-layout={layout} data-sidebar={desktopState}>
        <header className={styles.header}>
          <HeaderBrandLink />
          <span className={styles.spacer} />
          <ShellAccountMenu
            email={account.email}
            fullName={account.fullName}
            isPhone={isPhone}
            showsNameInButton={isDesktop}
            onLogOut={account.logOut}
          />
          {isPhone && (
            <button
              ref={menuButtonRef}
              type="button"
              aria-label={navigationLabel}
              title={navigationLabel}
              aria-expanded={isDrawerOpen}
              aria-controls={NAV_ID}
              onClick={toggleFromMenuButton}
              className={`tl-press ${styles.menuButton}`}
            >
              <Menu aria-hidden="true" size={20} />
            </button>
          )}
        </header>

        {!isDesktop && (
          <div
            aria-hidden="true"
            data-testid="drawer-scrim"
            data-shown={isDrawerOpen || undefined}
            onClick={() => setIsDrawerOpen(false)}
            className={styles.scrim}
          />
        )}

        <nav
          ref={navRef}
          id={NAV_ID}
          aria-label="Main"
          data-open={isOpen || undefined}
          data-peek={peek.isPeeking || undefined}
          data-drawer-open={isDrawerOpen || undefined}
          onKeyDown={handleNavKeyDown}
          onPointerEnter={peek.onPointerEnter}
          onPointerLeave={peek.onPointerLeave}
          onFocus={peek.onFocus}
          onBlur={peek.onBlur}
          className={styles.nav}
        >
          <SidebarCard />
          <ShellSidebar
            roles={roles}
            openRoleId={openRoleIdFrom(pathname)}
            versions={versions}
            isLabelled={isLabelled}
            isPhone={isPhone}
            currentMark={currentMark}
            onRetry={onRetryRoles}
            onChoice={handleChoice}
            onCloseDrawer={() => setIsDrawerOpen(false)}
          />
          {!isPhone && (
            <button
              ref={edgeButtonRef}
              type="button"
              aria-label={edgeLabel}
              title={edgeLabel}
              aria-expanded={isPinnedOpen}
              aria-controls={NAV_ID}
              onClick={toggleFromEdge}
              className={styles.edgeButton}
            >
              <span aria-hidden="true" className={styles.edgeDisc}>
                <ChevronLeft size={14} className={styles.edgeChevron} />
              </span>
            </button>
          )}
        </nav>

        <main className={styles.content}>{children}</main>
      </div>
    </ShellContext.Provider>
  );
}

// The white card behind the sidebar (edge variant A: accent segments on the four rounded
// corners, joined by a light peach hairline). The fixed left cap and the body that slides under
// it make the card fold to the left with transform only (NFR-28).
function SidebarCard() {
  return (
    <>
      <span aria-hidden="true" className={styles.cap}>
        <span className={`${styles.corner} ${styles.cornerTopLeft}`} />
        <span className={`${styles.corner} ${styles.cornerBottomLeft}`} />
      </span>
      <span aria-hidden="true" className={styles.bodyClip}>
        <span className={styles.body}>
          <span className={styles.peekShadow} />
          <span className={`${styles.corner} ${styles.cornerTopRight}`} />
          <span className={`${styles.corner} ${styles.cornerBottomRight}`} />
        </span>
      </span>
    </>
  );
}
