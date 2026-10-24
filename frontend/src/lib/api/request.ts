import { getSupabaseClient } from "@/lib/supabase/client";
import { endSession } from "@/lib/supabase/session";
import { backendUrl } from "./backendUrl";
import { ApiError, SessionExpiredError, apiErrorFromResponse } from "./errors";

// The only code that calls the FastAPI backend (D-40). Components never call fetch directly.

const HTTP_UNAUTHORIZED = 401;
const HTTP_ACCEPTED = 202;
const HTTP_NO_CONTENT = 204;

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
};

// A recruiter-side request with the session token (S1-B5). On "not authenticated" the session
// is renewed once and the request repeated once (S1-E12); if that fails, the session ends and
// the recruiter pages send the user to login with the "Your session expired" notice (S1-E1).
export async function apiRequest<Result>(path: string, options: RequestOptions = {}): Promise<Result> {
  const token = await currentAccessToken();
  if (!token) throw new SessionExpiredError();

  let response = await send(path, options, token);
  if (response.status === HTTP_UNAUTHORIZED) {
    const renewedToken = await renewedAccessToken();
    if (!renewedToken) return expireSession();
    response = await send(path, options, renewedToken);
    if (response.status === HTTP_UNAUTHORIZED) return expireSession();
  }

  if (!response.ok) throw await apiErrorFromResponse(response);
  // A delete answers 204 and a re-evaluate 202, both with no body (Specs 4 and 5); the caller's
  // Result is then void.
  if (response.status === HTTP_NO_CONTENT || response.status === HTTP_ACCEPTED) return undefined as Result;
  return (await response.json()) as Result;
}

async function send(path: string, options: RequestOptions, token: string): Promise<Response> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  try {
    return await fetch(backendUrl(path), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    // fetch rejects only when the request did not complete (offline, DNS, CORS).
    throw new ApiError("network");
  }
}

async function currentAccessToken(): Promise<string | null> {
  const { data } = await getSupabaseClient().auth.getSession();
  return data.session?.access_token ?? null;
}

async function renewedAccessToken(): Promise<string | null> {
  const { data, error } = await getSupabaseClient().auth.refreshSession();
  if (error) return null;
  return data.session?.access_token ?? null;
}

async function expireSession(): Promise<never> {
  await endSession("expired");
  throw new SessionExpiredError();
}
