import {
  EMAIL_MAX_LENGTH,
  RECRUITER_NAME_MAX_LENGTH,
  RECRUITER_NAME_MIN_LENGTH,
} from "@/lib/constants";
import { FIELD_MESSAGES, type AuthMode } from "./copy";
import { isPasswordTooLong, meetsAllPasswordRules } from "./passwordRules";

// Spec 1 validation rules. Supabase Auth checks them again; these exist for the user (Conventions).

// One "@", something on both sides, and a dot in the domain. Supabase has the final word.
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Letters and combining marks of any script, spaces, hyphens, and the apostrophes ' and ’. Any
// script is the one exception to English only, for this display-only field (S1-B16, D-66).
const FULL_NAME_CHARACTERS = /^[\p{L}\p{M} '’-]+$/u;

export type FieldErrors = {
  fullName?: string;
  email?: string;
  password?: string;
};

// The name is saved trimmed (S1-B17, S1-E21).
export function normalizeFullName(rawFullName: string): string {
  return rawFullName.trim();
}

// Counted in characters (code points), so a letter outside the basic plane counts once.
export function fullNameError(normalizedFullName: string): string | undefined {
  if (normalizedFullName === "") return FIELD_MESSAGES.missingFullName;
  const length = Array.from(normalizedFullName).length;
  if (length < RECRUITER_NAME_MIN_LENGTH || length > RECRUITER_NAME_MAX_LENGTH) {
    return FIELD_MESSAGES.fullNameLength;
  }
  if (!FULL_NAME_CHARACTERS.test(normalizedFullName)) return FIELD_MESSAGES.fullNameCharacters;
  return undefined;
}

// After an error is shown, typing may only remove it: a name that became valid drops the error,
// and a new error waits for the next blur or submit (S1-B16, following the S1-B15 pattern).
export function followingFullNameError(
  rawFullName: string,
  shownError: string | undefined,
): string | undefined {
  if (!shownError) return undefined;
  return fullNameError(normalizeFullName(rawFullName)) ? shownError : undefined;
}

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

// Passwords are never trimmed: spaces are part of the password (S1-E15). Log in checks only that
// one was entered, so existing accounts keep working (S1-B11).
export function passwordError(mode: AuthMode, password: string): string | undefined {
  if (mode === "login") {
    return password.length === 0 ? FIELD_MESSAGES.missingPassword : undefined;
  }
  if (!meetsAllPasswordRules(password)) return FIELD_MESSAGES.passwordRequirements;
  if (isPasswordTooLong(password)) return FIELD_MESSAGES.passwordTooLong;
  return undefined;
}

// After a failed submit on Sign up the error follows the password, so a stale error is never
// shown while the password is valid. "Too long" only goes away; it appears on submit (S1-B15).
export function followingPasswordError(
  password: string,
  shownError: string | undefined,
): string | undefined {
  if (!meetsAllPasswordRules(password)) return FIELD_MESSAGES.passwordRequirements;
  if (shownError === FIELD_MESSAGES.passwordTooLong && isPasswordTooLong(password)) {
    return shownError;
  }
  return undefined;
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
