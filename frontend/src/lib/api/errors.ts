// Error answers of the backend, turned into what the screens need (D-40, D-44).
// The backend body is {"error": {"code": "...", "message": "..."}}; the code is stable. A
// validation error adds "fields": [{"field": "...", "rule": "..."}] (architecture.md section 4).

export const UNEXPECTED_ERROR_MESSAGE = "Something went wrong. Please try again.";

export type ApiErrorKind =
  | "not_found"
  | "validation_failed"
  | "edit_conflict"
  | "role_limit_reached"
  | "service_unavailable"
  | "network"
  | "unexpected";

// One broken rule of a validation error: the field path and the rule code, never the value.
export type FieldRuleError = {
  field: string;
  rule: string;
};

const MESSAGES: Record<ApiErrorKind, string> = {
  // Not found is shown as the Not found page, not as a message (S1-B6).
  not_found: "This page could not be found.",
  // The screens show these as field errors or notices of their own; this is the fallback.
  validation_failed: UNEXPECTED_ERROR_MESSAGE,
  edit_conflict: UNEXPECTED_ERROR_MESSAGE,
  role_limit_reached: UNEXPECTED_ERROR_MESSAGE,
  service_unavailable: "The service is temporarily unavailable. Please try again later.",
  network: UNEXPECTED_ERROR_MESSAGE,
  unexpected: UNEXPECTED_ERROR_MESSAGE,
};

// A request failed with an answer the screen shows (never technical text, NFR-26).
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly fields: FieldRuleError[];
  // The backend's own code, for screens that tell more codes apart than `kind` does (the
  // public application form, Spec 3). Null when the answer had no readable code.
  readonly code: string | null;

  constructor(kind: ApiErrorKind, fields: FieldRuleError[] = [], code: string | null = null) {
    super(MESSAGES[kind]);
    this.name = "ApiError";
    this.kind = kind;
    this.fields = fields;
    this.code = code;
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

// A missing resource and someone else's give the same answer (S1-B6); a closed public link
// is one too (Spec 3).
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.kind === "not_found";
}

const KIND_BY_CODE: Record<string, ApiErrorKind> = {
  not_found: "not_found",
  // The public application page's closed link (Spec 3) is shown like a missing page.
  role_closed: "not_found",
  validation_failed: "validation_failed",
  edit_conflict: "edit_conflict",
  role_limit_reached: "role_limit_reached",
  service_unavailable: "service_unavailable",
};

type ErrorBody = { code: string | null; fields: FieldRuleError[] };

export async function apiErrorFromResponse(response: Response): Promise<ApiError> {
  const { code, fields } = await readErrorBody(response);
  return new ApiError((code && KIND_BY_CODE[code]) || "unexpected", fields, code);
}

async function readErrorBody(response: Response): Promise<ErrorBody> {
  try {
    const body: unknown = await response.json();
    if (!isObject(body) || !isObject(body.error)) return { code: null, fields: [] };
    const code = typeof body.error.code === "string" ? body.error.code : null;
    return { code, fields: readFields(body.error.fields) };
  } catch {
    // A body that is not our JSON shape (for example a proxy's HTML page) is unexpected.
    return { code: null, fields: [] };
  }
}

function readFields(value: unknown): FieldRuleError[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is FieldRuleError =>
      isObject(item) && typeof item.field === "string" && typeof item.rule === "string",
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
