"use client";

import { UnexpectedErrorState } from "@/components/UnexpectedErrorState";
import styles from "../NotFoundPage.module.css";

type RecruiterErrorPageProps = { error: Error & { digest?: string }; retry: () => void };

// An exception thrown while a recruiter page renders. Next.js puts this file inside
// (recruiter)/layout.tsx, so the state is inside the shell, which has the main landmark
// (UI-B1, UI-AC1). The error is not shown (NFR-26).
export default function RecruiterErrorPage({ retry }: RecruiterErrorPageProps) {
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <UnexpectedErrorState onRetry={retry} hasRolesLink />
      </div>
    </div>
  );
}
