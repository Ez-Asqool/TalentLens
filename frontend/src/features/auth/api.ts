import { getSupabaseClient } from "@/lib/supabase/client";
import type { AuthMode } from "./copy";

// Sign up and log in go straight to Supabase Auth; the password never reaches our backend (S1-B1).
// On Sign up the trimmed full name goes to Supabase only, as user metadata under `full_name`; it is
// never sent to our backend in a body, a query, or an address (S1-B17, D-66).
// Returns the error to show, or null when a session was created.
export async function submitCredentials(
  mode: AuthMode,
  normalizedEmail: string,
  password: string,
  normalizedFullName: string,
): Promise<unknown> {
  const auth = getSupabaseClient().auth;
  const credentials = { email: normalizedEmail, password };
  try {
    const { data, error } =
      mode === "login"
        ? await auth.signInWithPassword(credentials)
        : await auth.signUp({
            ...credentials,
            options: { data: { full_name: normalizedFullName } },
          });
    if (error) return error;
    // Without a session the project still asks for email confirmation, which V1 turns off (S1-B2).
    if (!data.session) return new Error("Sign up returned no session.");
    return null;
  } catch (thrown) {
    return thrown;
  }
}
