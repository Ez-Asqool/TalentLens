import { UNEXPECTED_ERROR_MESSAGE } from "@/lib/api/errors";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";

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
  shortPassword: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
  passwordHelper: `At least ${PASSWORD_MIN_LENGTH} characters`,
};

export const BANNER_MESSAGES = {
  invalidCredentials: "Invalid email or password",
  rateLimited: "Too many attempts. Try again later.",
  sessionExpired: "Your session expired. Log in to continue.",
  unexpected: UNEXPECTED_ERROR_MESSAGE,
  retryLabel: "Try again",
};
