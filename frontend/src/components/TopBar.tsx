"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Menu, X } from "lucide-react";
import styles from "./TopBar.module.css";

type OpenMenu = "account" | "mobile" | null;

type TopBarProps = {
  email: string;
};

// "amara.osei@example.com" becomes "AO".
function initialsFromEmail(email: string): string {
  const nameParts = email.split("@")[0].split(/[._-]/).filter(Boolean);
  const initials = nameParts.length > 1 ? nameParts[0][0] + nameParts[1][0] : email.slice(0, 2);
  return initials.toUpperCase();
}

function logOut(closeMenu: () => void) {
  closeMenu();
  // Not wired yet: Spec 1, S1-B10 (log out through Supabase Auth, then go to /login).
}

export function TopBar({ email }: TopBarProps) {
  const pathname = usePathname();
  const isRolesSection = pathname.startsWith("/roles");
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);

  const accountRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);

  // Escape closes the open menu and returns focus to its button; a click outside closes it.
  useEffect(() => {
    if (openMenu === null) return;
    const container = openMenu === "account" ? accountRef.current : mobileRef.current;
    const toggleButton = openMenu === "account" ? accountButtonRef.current : mobileButtonRef.current;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpenMenu(null);
      toggleButton?.focus();
    }

    function handlePointerDown(event: PointerEvent) {
      if (container && !container.contains(event.target as Node)) setOpenMenu(null);
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [openMenu]);

  const closeMenu = () => setOpenMenu(null);
  const toggleMenu = (menu: Exclude<OpenMenu, null>) =>
    setOpenMenu((current) => (current === menu ? null : menu));

  const initials = initialsFromEmail(email);
  const isAccountOpen = openMenu === "account";
  const isMobileOpen = openMenu === "mobile";
  const MobileIcon = isMobileOpen ? X : Menu;

  return (
    <header className={styles.bar}>
      <Link href="/roles" className={styles.wordmark}>
        TalentLens
      </Link>

      <nav aria-label="Primary" className={styles.nav}>
        <Link
          href="/roles"
          aria-current={isRolesSection ? "page" : undefined}
          className={styles.navLink}
        >
          Roles
        </Link>
        {isRolesSection && <span aria-hidden="true" className={`tl-grow-x ${styles.navIndicator}`} />}
      </nav>

      <div ref={accountRef} className={styles.account}>
        <button
          ref={accountButtonRef}
          type="button"
          aria-expanded={isAccountOpen}
          aria-controls="account-menu"
          onClick={() => toggleMenu("account")}
          className={styles.accountButton}
        >
          <span aria-hidden="true" className={styles.avatar}>
            {initials}
          </span>
          <span className={styles.accountEmail}>{email}</span>
          <ChevronDown aria-hidden="true" size={14} className={styles.mutedIcon} />
        </button>
        <div id="account-menu" data-open={isAccountOpen} className={styles.accountMenu}>
          <p className={styles.signedIn}>
            <span className={styles.signedInLabel}>Signed in as</span>
            <span className={styles.signedInEmail}>{email}</span>
          </p>
          <button type="button" onClick={() => logOut(closeMenu)} className={styles.menuItem}>
            <LogOut aria-hidden="true" size={16} className={styles.mutedIcon} />
            Log out
          </button>
        </div>
      </div>

      <div ref={mobileRef} className={styles.mobile}>
        <button
          ref={mobileButtonRef}
          type="button"
          aria-label="Menu"
          aria-expanded={isMobileOpen}
          aria-controls="mobile-menu"
          onClick={() => toggleMenu("mobile")}
          className={styles.mobileButton}
        >
          <MobileIcon aria-hidden="true" size={20} />
        </button>
        <div id="mobile-menu" data-open={isMobileOpen} className={styles.mobileMenu}>
          <nav aria-label="Primary">
            <Link
              href="/roles"
              aria-current={isRolesSection ? "page" : undefined}
              onClick={closeMenu}
              className={styles.mobileLink}
            >
              <span aria-hidden="true" className={styles.mobileLinkMark} />
              Roles
            </Link>
          </nav>
          <span aria-hidden="true" className={styles.divider} />
          <p className={styles.mobileUser}>
            <span aria-hidden="true" className={styles.avatar}>
              {initials}
            </span>
            <span className={styles.signedIn}>
              <span className={styles.signedInLabel}>Signed in as</span>
              <span className={styles.signedInEmail}>{email}</span>
            </span>
          </p>
          <button type="button" onClick={() => logOut(closeMenu)} className={styles.mobileLogOut}>
            <LogOut aria-hidden="true" size={18} className={styles.mutedIcon} />
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
