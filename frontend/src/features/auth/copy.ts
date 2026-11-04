import { UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import {
  PASSWORD_MIN_LENGTH,
  RECRUITER_NAME_MAX_LENGTH,
  RECRUITER_NAME_MIN_LENGTH,
} from "@/lib/constants";
import type { PasswordRuleId, PasswordRuleResult } from "./passwordRules";

// The copy table of docs/design/Auth Screens.dc.html, and the messages of Spec 1.

export type AuthMode = "login" | "signup";

export const SCREEN_COPY: Record<
  AuthMode,
  {
    heading: string;
    subtitle: string;
    submitLabel: string;
    busyLabel: string;
    switchLead: string;
    switchLabel: string;
  }
> = {
  login: {
    heading: "Welcome back",
    subtitle: "Log in to your TalentLens workspace.",
    submitLabel: "Log in",
    busyLabel: "Logging in",
    switchLead: "Don’t have an account?",
    switchLabel: "Sign up",
  },
  signup: {
    heading: "Create your account",
    subtitle: "Start evaluating candidates against clear criteria.",
    submitLabel: "Sign up",
    busyLabel: "Signing up",
    switchLead: "Already have an account?",
    switchLabel: "Log in",
  },
};

export const FIELD_MESSAGES = {
  invalidEmail: "Enter a valid email address.",
  // Not defined by Spec 1; from the design copy table (empty password on Log in).
  missingPassword: "Enter your password.",
  passwordRequirements: "Password must meet all the requirements below.",
  passwordTooLong: "Password is too long.",
  // Sign up only (S1-B16; Auth Screens frames 03 to 05).
  missingFullName: "Enter your full name.",
  fullNameLength: `Your name must be between ${RECRUITER_NAME_MIN_LENGTH} and ${RECRUITER_NAME_MAX_LENGTH} characters.`,
  fullNameCharacters: "Use letters, spaces, hyphens or apostrophes only.",
};

export const FULL_NAME_COPY = {
  label: "Full name",
  placeholder: "e.g. Sara Lindqvist",
};

// The Sign up password checklist (S1-B12) and its texts for screen readers (S1-B13, S1-B14).
export const PASSWORD_RULE_COPY: Record<PasswordRuleId, { label: string; spokenName: string }> = {
  length: {
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    spokenName: `at least ${PASSWORD_MIN_LENGTH} characters`,
  },
  lowercase: { label: "One lowercase letter (a-z)", spokenName: "one lowercase letter" },
  uppercase: { label: "One uppercase letter (A-Z)", spokenName: "one uppercase letter" },
  digit: { label: "One number (0-9)", spokenName: "one number" },
  symbol: { label: "One symbol (for example ! @ # $)", spokenName: "one symbol" },
};

export const PASSWORD_RULES_COPY = {
  description: `Password must have at least ${PASSWORD_MIN_LENGTH} characters, a lowercase letter, an uppercase letter, a number and a symbol.`,
  listLabel: "Password requirements",
  metSuffix: ", met",
  notMetSuffix: ", not met",
  allMet: "All password requirements met.",
};

// "{n} of {total} password requirements met. Still needed: {list}." (S1-B14)
export function passwordRulesSummary(results: PasswordRuleResult[]): string {
  const unmet = results.filter((result) => !result.isMet);
  if (unmet.length === 0) return PASSWORD_RULES_COPY.allMet;
  const metCount = results.length - unmet.length;
  const stillNeeded = unmet.map((result) => PASSWORD_RULE_COPY[result.id].spokenName).join(", ");
  return `${metCount} of ${results.length} password requirements met. Still needed: ${stillNeeded}.`;
}

export const BANNER_MESSAGES = {
  invalidCredentials: "Invalid email or password",
  rateLimited: "Too many attempts. Try again later.",
  sessionExpired: "Your session expired. Log in to continue.",
  unexpected: UNEXPECTED_ERROR_MESSAGE,
  retryLabel: "Try again",
};
