import { isAuthApiError, isAuthRetryableFetchError, isAuthWeakPasswordError } from "@supabase/supabase-js";
import { FIELD_MESSAGES } from "./copy";

// What the form shows when Supabase Auth refuses or fails (Spec 1 UI states).
export type AuthFailure =
  | { kind: "invalidCredentials" }
  | { kind: "emailExists" }
  | { kind: "rateLimited" }
  // Supabase's own password check refused the password (S1-AC23, S1-E20).
  | { kind: "weakPassword" }
  | { kind: "field"; field: "email" | "password"; message: string }
  // Network errors (S1-E7) and anything else: the generic message with a retry option.
  | { kind: "unexpected" };

const HTTP_TOO_MANY_REQUESTS = 429;
const RATE_LIMIT_CODES = new Set(["over_request_rate_limit", "over_email_send_rate_limit"]);
// Supabase answers a sign up with an existing email with one of these when email
// confirmation is off (S1-B2).
const EMAIL_EXISTS_CODES = new Set(["user_already_exists", "email_exists"]);

export function authFailureFrom(error: unknown): AuthFailure {
  if (isAuthRetryableFetchError(error)) return { kind: "unexpected" };
  if (isAuthWeakPasswordError(error)) return { kind: "weakPassword" };
  if (!isAuthApiError(error)) return { kind: "unexpected" };
  // The code alone is enough, whichever error class the library uses for it.
  if (error.code === "weak_password") return { kind: "weakPassword" };

  if (error.status === HTTP_TOO_MANY_REQUESTS || RATE_LIMIT_CODES.has(error.code ?? "")) {
    return { kind: "rateLimited" };
  }
  // The same message for an unknown email and a wrong password (S1-AC6, S1-E4).
  if (error.code === "invalid_credentials") return { kind: "invalidCredentials" };
  if (EMAIL_EXISTS_CODES.has(error.code ?? "")) return { kind: "emailExists" };
  // Supabase also answers validation_failed for a password over 72 bytes, but the form never
  // sends one (S1-AC22), so the code is not mapped to "Password is too long.".
  if (error.code === "email_address_invalid" || error.code === "validation_failed") {
    return { kind: "field", field: "email", message: FIELD_MESSAGES.invalidEmail };
  }
  return { kind: "unexpected" };
}
