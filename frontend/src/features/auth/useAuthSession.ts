"use client";

import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";

export type AuthSession =
  | { status: "loading" }
  // wasSignedIn tells "never logged in" (S1-AC7) apart from "the session just ended" (S1-E1, S1-E10).
  | { status: "signedOut"; wasSignedIn: boolean }
  // fullName is null for an account made before v2.15, or with a blank name (S1-E22).
  | { status: "signedIn"; email: string; fullName: string | null };

// The display name kept in Supabase user_metadata at Sign up (S1-B17, D-66). It is only shown
// in this browser; it is never sent to the application's backend.
function fullNameOf(user: Pick<User, "user_metadata">): string | null {
  const name: unknown = user.user_metadata?.full_name;
  if (typeof name !== "string") return null;
  const trimmed = name.trim();
  return trimmed === "" ? null : trimmed;
}

// The session as Supabase keeps it in this browser. Supabase reports the stored session first,
// then every change, including a log out in another tab of the same browser (S1-E10).
export function useAuthSession(): AuthSession {
  const [session, setSession] = useState<AuthSession>({ status: "loading" });

  useEffect(() => {
    const { data } = getSupabaseClient().auth.onAuthStateChange((_event, currentSession) => {
      setSession((previous) =>
        currentSession
          ? {
              status: "signedIn",
              email: currentSession.user.email ?? "",
              fullName: fullNameOf(currentSession.user),
            }
          : { status: "signedOut", wasSignedIn: previous.status === "signedIn" },
      );
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}
