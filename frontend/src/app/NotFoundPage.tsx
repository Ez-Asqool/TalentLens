"use client";

import { usePathname } from "next/navigation";
import { PageNotFound } from "@/components/NotFoundStates";
import { RecruiterArea } from "./(recruiter)/RecruiterShell";
import styles from "./NotFoundPage.module.css";

// Recruiter pages all live under /roles (architecture section 11).
const RECRUITER_PATH = "/roles";

function isRecruiterPath(pathname: string): boolean {
  return pathname === RECRUITER_PATH || pathname.startsWith(`${RECRUITER_PATH}/`);
}

// The Not found page. Next.js renders the root not-found inside the root layout only, so a
// recruiter address puts the shell around it here (UI-B1). Any other address (a mistyped public
// link, for example) shows it without the shell and without a session check, so a candidate is
// never sent to Log in. The shell has its own main landmark; without it the page adds one.
export function NotFoundPage() {
  const pathname = usePathname();
  const content = (
    <div className={styles.card}>
      <PageNotFound />
    </div>
  );
  if (isRecruiterPath(pathname)) {
    return (
      <RecruiterArea>
        <div className={styles.page}>{content}</div>
      </RecruiterArea>
    );
  }
  return <main className={styles.page}>{content}</main>;
}
