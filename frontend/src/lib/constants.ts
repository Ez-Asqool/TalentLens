// Constants from the Constants table of docs/specs.md, with the same names and values.
// The backend (backend/app/core/constants.py) is the authority; these exist for the UI only.
// Only the constants the frontend uses so far are listed.

export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
// Counted in UTF-8 bytes, like Supabase Auth (D-46).
export const PASSWORD_MAX_LENGTH = 72;
// A Sign up password needs one character from each set (D-46). The symbols are the 32 characters
// listed in the Supabase docs, the ASCII punctuation characters; a space is not one of them.
export const PASSWORD_REQUIRED_CHARACTER_SETS = {
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digit: "0123456789",
  symbol: "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~",
} as const;
export const MAX_ROLES_PER_USER = 5;
export const ROLE_NEARLY_FULL_REMAINING = 5;
