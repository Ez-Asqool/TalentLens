"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";

export type AuthSession =
  | { status: "loading" }
  // wasSignedIn tells "never logged in" (S1-AC7) apart from "the session just ended" (S1-E1, S1-E10).
  | { status: "signedOut"; wasSignedIn: boolean }
  | { status: "signedIn"; email: string };

// The session as Supabase keeps it in this browser. Supabase reports the stored session first,
// then every change, including a log out in another tab of the same browser (S1-E10).
export function useAuthSession(): AuthSession {
  const [session, setSession] = useState<AuthSession>({ status: "loading" });

  useEffect(() => {
    const { data } = getSupabaseClient().auth.onAuthStateChange((_event, currentSession) => {
      setSession((previous) =>
        currentSession
          ? { status: "signedIn", email: currentSession.user.email ?? "" }
          : { status: "signedOut", wasSignedIn: previous.status === "signedIn" },
      );
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}
