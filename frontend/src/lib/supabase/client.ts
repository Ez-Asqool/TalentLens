import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// The browser's Supabase client, used for sign up, log in, log out, and the session only
// (D-17, S1-B8). It holds the public key, which reaches no application data (S1-AC13).
let browserClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (browserClient) return browserClient;

  // Written out in full: Next.js inlines only literal process.env.NEXT_PUBLIC_* references.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabasePublicKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.");
  }

  browserClient = createClient(supabaseUrl, supabasePublicKey, {
    auth: {
      // The session survives reloads and is renewed automatically (S1-B4).
      persistSession: true,
      autoRefreshToken: true,
      // No email links in V1 (S1-B2, no password reset), so the URL never carries a session.
      detectSessionInUrl: false,
    },
  });
  return browserClient;
}
