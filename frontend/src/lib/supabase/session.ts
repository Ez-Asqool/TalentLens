import { getSupabaseClient } from "./client";

// Why this tab ended the session. The recruiter pages read it once when the session ends,
// to choose between the plain login page (log out) and the "Your session expired" notice.
export type SessionEndReason = "logout" | "expired";

let pendingEndReason: SessionEndReason | null = null;

// Ends the session in this browser only (scope "local", S1-B10): the refresh token of this
// session is revoked, and the stored session is removed even when the network call fails.
export async function endSession(reason: SessionEndReason): Promise<void> {
  pendingEndReason = reason;
  await getSupabaseClient().auth.signOut({ scope: "local" });
}

// Returns the reason once, then forgets it. Null means the session ended elsewhere: in another
// tab (S1-E10) or because it could no longer be renewed (S1-E1).
export function takeSessionEndReason(): SessionEndReason | null {
  const reason = pendingEndReason;
  pendingEndReason = null;
  return reason;
}
