"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { SCREEN_COPY, type AuthMode } from "../copy";
import { DASHBOARD_PATH, LOGIN_PATH, SIGNUP_PATH, safeNextPath } from "../redirects";
import { useAuthSession } from "../useAuthSession";
import { AuthForm } from "./AuthForm";
import styles from "./AuthScreen.module.css";

type AuthScreenProps = {
  mode: AuthMode;
  // The protected page that sent the user here (S1-B3); used by Log in only.
  nextPath?: string;
  showExpiredNotice?: boolean;
};

// The Log in and Sign up screens (screens 1 and 2, docs/design/Auth Screen.dc.html).
export function AuthScreen({ mode, nextPath, showExpiredNotice = false }: AuthScreenProps) {
  const copy = SCREEN_COPY[mode];
  const session = useAuthSession();
  const router = useRouter();
  const destination = mode === "login" ? safeNextPath(nextPath) : DASHBOARD_PATH;

  // One rule for both cases: a user who arrives signed in (S1-B7) and a user who has just
  // logged in or signed up (S1-B3) are sent on as soon as the session exists.
  useEffect(() => {
    if (session.status === "signedIn") router.replace(destination);
  }, [session.status, destination, router]);

  return (
    <main className={styles.page}>
      <div className={`tl-enter ${styles.column}`}>
        <div className={styles.brand}>
          <p className={styles.wordmark}>TalentLens</p>
          <span aria-hidden="true" className={styles.rule} />
        </div>

        <div className={styles.card}>
          <div className={styles.intro}>
            <h1 className={styles.heading}>{copy.heading}</h1>
            <p className={styles.subtitle}>{copy.subtitle}</p>
          </div>
          <AuthForm
            mode={mode}
            showExpiredNotice={mode === "login" && showExpiredNotice}
          />
        </div>

        <p className={styles.switch}>
          {copy.switchLead}{" "}
          <Link href={mode === "login" ? SIGNUP_PATH : LOGIN_PATH} className={styles.switchLink}>
            {copy.switchLabel}
          </Link>
        </p>
      </div>
    </main>
  );
}
