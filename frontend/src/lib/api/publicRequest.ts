import { ApiError, apiErrorFromResponse } from "./errors";
import { backendUrl } from "./backendUrl";

// Requests of the public application page (Spec 3). They go straight to the FastAPI backend,
// never through a Next.js route (architecture.md section 6), and carry no session: no
// Authorization header and no cookies (S1-B5).

export async function publicGetJson<Result>(path: string): Promise<Result> {
  return readResult<Result>(await send(path, { method: "GET" }));
}

// The browser sets the multipart Content-Type with its boundary itself.
export async function publicPostForm<Result>(path: string, form: FormData): Promise<Result> {
  return readResult<Result>(await send(path, { method: "POST", body: form }));
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(backendUrl(path), { ...init, credentials: "omit" });
  } catch {
    // fetch rejects only when the request did not complete (offline, DNS, CORS).
    throw new ApiError("network");
  }
}

async function readResult<Result>(response: Response): Promise<Result> {
  if (!response.ok) throw await apiErrorFromResponse(response);
  return (await response.json()) as Result;
}
