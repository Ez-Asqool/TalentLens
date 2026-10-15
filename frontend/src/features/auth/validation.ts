import { EMAIL_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/constants";
import { FIELD_MESSAGES, type AuthMode } from "./copy";

// Spec 1 validation rules. Supabase Auth checks them again; these exist for the user (Conventions).

// One "@", something on both sides, and a dot in the domain. Supabase has the final word.
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FieldErrors = {
  email?: string;
  password?: string;
};

// Emails are compared trimmed and lowercased (S1-E2).
export function normalizeEmail(rawEmail: string): string {
  return rawEmail.trim().toLowerCase();
}

export function emailError(normalizedEmail: string): string | undefined {
  if (normalizedEmail.length > EMAIL_MAX_LENGTH || !EMAIL_FORMAT.test(normalizedEmail)) {
    return FIELD_MESSAGES.invalidEmail;
  }
  return undefined;
}

// Passwords are never trimmed: spaces are part of the password.
export function passwordError(mode: AuthMode, password: string): string | undefined {
  if (mode === "login") {
    return password.length === 0 ? FIELD_MESSAGES.missingPassword : undefined;
  }
  return password.length < PASSWORD_MIN_LENGTH ? FIELD_MESSAGES.shortPassword : undefined;
}

export function validateCredentials(
  mode: AuthMode,
  normalizedEmail: string,
  password: string,
): FieldErrors {
  const errors: FieldErrors = {};
  const emailMessage = emailError(normalizedEmail);
  const passwordMessage = passwordError(mode, password);
  if (emailMessage) errors.email = emailMessage;
  if (passwordMessage) errors.password = passwordMessage;
  return errors;
}
