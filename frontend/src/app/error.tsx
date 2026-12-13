"use client";

import { UnexpectedErrorState } from "@/components/UnexpectedErrorState";
import styles from "./NotFoundPage.module.css";

type ErrorPageProps = { error: Error & { digest?: string }; retry: () => void };

// An exception thrown while a page outside the recruiter area renders (Log in, Sign up, the
// public page): no shell and no session check (UI-B1, UI-AC1). Recruiter pages have their own
// error file inside the shell, (recruiter)/error.tsx. The error is not shown (NFR-26). The page
// frame is the Not found page's: the same system-page card. Only Try again: no Go to Roles, which
// would send a candidate on a failing public page to Log in (owner decision, 2026-11-12).
export default function ErrorPage({ retry }: ErrorPageProps) {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <UnexpectedErrorState onRetry={retry} />
      </div>
    </main>
  );
}
