import { vi } from "vitest";

// A stand-in for the Supabase browser client in tests: no network, and the session is set by
// the test. Install it with installFakeSupabase() and mock "@/lib/supabase/client" with
// fakeSupabaseClient (see the component tests).

export type FakeSession = {
  access_token: string;
  user: { email: string; user_metadata: { full_name?: string } };
};

type AuthListener = (event: string, session: FakeSession | null) => void;

// Without a full name, like an account made before v2.15 (S1-E22).
export function fakeSession(email = "recruiter@example.com", accessToken = "token-1", fullName?: string): FakeSession {
  const userMetadata = fullName === undefined ? {} : { full_name: fullName };
  return { access_token: accessToken, user: { email, user_metadata: userMetadata } };
}

function createFakeSupabase(initialSession: FakeSession | null) {
  let session = initialSession;
  const listeners = new Set<AuthListener>();

  const notify = (event: string) => {
    for (const listener of listeners) listener(event, session);
  };

  const auth = {
    // Like Supabase: reports the stored session first (asynchronously), then every change.
    onAuthStateChange: vi.fn((listener: AuthListener) => {
      listeners.add(listener);
      void Promise.resolve().then(() => listener("INITIAL_SESSION", session));
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    }),
    getSession: vi.fn(async () => ({ data: { session }, error: null })),
    refreshSession: vi.fn(async () => ({ data: { session }, error: null })),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(async () => {
      session = null;
      notify("SIGNED_OUT");
      return { error: null };
    }),
  };

  return {
    client: { auth },
    auth,
    // A session change made outside this component, for example in another tab.
    changeSession(nextSession: FakeSession | null, event: string) {
      session = nextSession;
      notify(event);
    },
  };
}

export type FakeSupabase = ReturnType<typeof createFakeSupabase>;

let current: FakeSupabase | null = null;

export function installFakeSupabase(initialSession: FakeSession | null = null): FakeSupabase {
  current = createFakeSupabase(initialSession);
  return current;
}

export function fakeSupabaseClient() {
  if (!current) throw new Error("Call installFakeSupabase() in the test first.");
  return current.client;
}
