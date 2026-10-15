// Error answers of the backend, turned into what the screens need (D-40, D-44).
// The backend body is {"error": {"code": "...", "message": "..."}}; the code is stable.

export const UNEXPECTED_ERROR_MESSAGE = "Something went wrong. Please try again.";

export type ApiErrorKind = "not_found" | "service_unavailable" | "network" | "unexpected";

const MESSAGES: Record<ApiErrorKind, string> = {
  // Not found is shown as the Not found page, not as a message (S1-B6).
  not_found: "This page could not be found.",
  service_unavailable: "The service is temporarily unavailable. Please try again later.",
  network: UNEXPECTED_ERROR_MESSAGE,
  unexpected: UNEXPECTED_ERROR_MESSAGE,
};

// A request failed with an answer the screen shows (never technical text, NFR-26).
export class ApiError extends Error {
  readonly kind: ApiErrorKind;

  constructor(kind: ApiErrorKind) {
    super(MESSAGES[kind]);
    this.name = "ApiError";
    this.kind = kind;
  }
}

// The session could not be renewed. The user is already on the way to the login page with
// the "Your session expired" notice, so the screen shows nothing for this (S1-E1).
export class SessionExpiredError extends Error {
  constructor() {
    super("Your session expired.");
    this.name = "SessionExpiredError";
  }
}

const KIND_BY_CODE: Record<string, ApiErrorKind> = {
  not_found: "not_found",
  service_unavailable: "service_unavailable",
};

export async function apiErrorFromResponse(response: Response): Promise<ApiError> {
  const code = await readErrorCode(response);
  return new ApiError((code && KIND_BY_CODE[code]) || "unexpected");
}

async function readErrorCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("error" in body)) return null;
    const error = body.error;
    if (typeof error !== "object" || error === null || !("code" in error)) return null;
    return typeof error.code === "string" ? error.code : null;
  } catch {
    // A body that is not our JSON shape (for example a proxy's HTML page) is unexpected.
    return null;
  }
}
