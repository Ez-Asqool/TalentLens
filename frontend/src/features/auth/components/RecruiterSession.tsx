"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { LoadingTitle } from "@/components/PageHeader";
import { endSession, takeSessionEndReason } from "@/lib/supabase/session";
import { LOGIN_PATH, currentPathWithQuery, loginPathFor } from "../redirects";
import { useAuthSession } from "../useAuthSession";

// The signed-in recruiter, as the app shell shows it (S1-B19). The full name stays in this
// browser: it is read from the Supabase session and never sent to the backend (S1-B17).
export type RecruiterAccount = {
  email: string;
  fullName: string | null;
  // Ends the session in this browser; the page then goes to login (S1-B10).
  logOut: () => void;
};

// Where a signed-out visitor of a recruiter page goes.
function signedOutDestination(wasSignedIn: boolean): string {
  const returnPath = currentPathWithQuery();
  // Opened while logged out: log in, then come back here (S1-AC7).
  if (!wasSignedIn) return loginPathFor(returnPath);
  // Logged out with the button: the plain login page (S1-B10).
  if (takeSessionEndReason() === "logout") return LOGIN_PATH;
  // The session ended without the button here: it could not be renewed (S1-E1), or the user
  // logged out in another tab (S1-E10). Either way this tab's session is gone.
  return loginPathFor(returnPath, { expired: true });
}

function logOut() {
  void endSession("logout");
}

// The session check of every recruiter page, shown without the app shell (UI-B1). It is for the
// user's experience only: the backend rejects every request without a valid token (S1-B5).
export function RecruiterSession({ children }: { children: (account: RecruiterAccount) => ReactNode }) {
  const session = useAuthSession();
  const router = useRouter();

  useEffect(() => {
    if (session.status === "signedOut") router.replace(signedOutDestination(session.wasSignedIn));
  }, [session, router]);

  if (session.status !== "signedIn") {
    // No recruiter content is shown before the session is known (architecture section 10). Like
    // every loading state, it has one visually hidden busy h1 (UI-B10, System Pages.dc.html).
    return <LoadingTitle>Checking your session</LoadingTitle>;
  }

  return children({ email: session.email, fullName: session.fullName, logOut });
}
