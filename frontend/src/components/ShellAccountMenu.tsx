"use client";

import { ChevronDown, LogOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./ShellAccountMenu.module.css";

type ShellAccountMenuProps = {
  email: string;
  fullName: string | null;
  // Phone shows the compact button and a panel the width of the header.
  isPhone: boolean;
  // Desktop shows the name in the button; tablet the initials only (Top Bar, shell variant).
  showsNameInButton: boolean;
  onLogOut: () => void;
};

function firstCharacter(word: string): string {
  return Array.from(word)[0] ?? "";
}

// The avatar's letters (Top Bar.dc.html): the first letters of the first and last word of the
// full name, or of the email's name part when there is no full name ("amara.osei" gives "AO").
export function accountInitials(fullName: string | null, email: string): string {
  const words = fullName
    ? fullName.split(/\s+/).filter(Boolean)
    : email.split("@")[0].split(/[._\-+]+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length > 1 ? firstCharacter(words[0]) + firstCharacter(words[words.length - 1]) : firstCharacter(words[0]);
  return letters.toUpperCase();
}

// The header account menu (S1-B19, D-66): the full name with the email under it in muted text,
// or the email alone for an account without a name (S1-E22). A disclosure button and a panel with
// Log out; Escape and a click outside close it.
export function ShellAccountMenu({ email, fullName, isPhone, showsNameInButton, onLogOut }: ShellAccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shownName = fullName ?? email;
  const initials = accountInitials(fullName, email);
  const menuId = isPhone ? "account-menu-phone" : "account-menu";

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      buttonRef.current?.focus();
    }

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen]);

  function logOut() {
    setIsOpen(false);
    onLogOut();
  }

  return (
    <div ref={containerRef} className={isPhone ? styles.phoneAccount : styles.account}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={isPhone ? `Menu, account: ${shownName}` : `Account: ${shownName}`}
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((current) => !current)}
        className={isPhone ? styles.phoneButton : styles.button}
      >
        <span aria-hidden="true" className={styles.avatar}>
          {initials}
        </span>
        {showsNameInButton && !isPhone && <span className={styles.buttonName}>{shownName}</span>}
        <ChevronDown aria-hidden="true" size={isPhone ? 20 : 16} className={styles.chevron} />
      </button>
      <div id={menuId} data-open={isOpen || undefined} className={isPhone ? styles.phoneMenu : styles.menu}>
        <div className={styles.identity}>
          <span aria-hidden="true" className={isPhone ? styles.avatar : styles.avatarLarge}>
            {initials}
          </span>
          <span className={styles.identityText}>
            <span className={styles.name}>{shownName}</span>
            {fullName && <span className={styles.email}>{email}</span>}
          </span>
        </div>
        <button type="button" onClick={logOut} className={styles.logOut}>
          <LogOut aria-hidden="true" size={isPhone ? 18 : 16} className={styles.logOutIcon} />
          Log out
        </button>
      </div>
    </div>
  );
}
