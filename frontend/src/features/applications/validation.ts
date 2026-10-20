import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, NAME_MIN_LENGTH } from "@/lib/constants";

// The field rules of the Spec 3 validation table, the same as the backend's
// (backend/app/applications/validation.py, D-51). The backend checks them again; these exist so
// the candidate sees the problem before sending. Rule codes are the backend's codes.

export type NameRule = "required" | "english_only" | "too_short" | "too_long";
export type EmailRule = "required" | "too_long" | "invalid";
export type ConsentRule = "required";

// Besides Latin letters (accented ones too), a name may have spaces, hyphens, both apostrophes
// and periods. Anything else (digits, "<", other symbols, other scripts) breaks english_only.
const NAME_PUNCTUATION = new Set([" ", "-", "'", "’", "."]);
const LATIN_LETTER = /^\p{Script=Latin}$/u;
const LETTER = /^\p{L}$/u;
// The backend's shape check: something@something.something, no spaces (S3-E23).
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Lengths are counted in characters (code points), as Python counts them.
function characterCount(text: string): number {
  return Array.from(text).length;
}

function isLatinLetter(character: string): boolean {
  return LETTER.test(character) && LATIN_LETTER.test(character);
}

function isEnglishName(name: string): boolean {
  // Composed form, so an "é" typed as "e" plus an accent mark counts as one letter.
  const characters = Array.from(name.normalize("NFC"));
  return (
    characters.some(isLatinLetter) &&
    characters.every((character) => isLatinLetter(character) || NAME_PUNCTUATION.has(character))
  );
}

export function nameRule(name: string): NameRule | null {
  const trimmed = name.trim();
  if (!trimmed) return "required";
  if (!isEnglishName(trimmed)) return "english_only";
  if (characterCount(trimmed) < NAME_MIN_LENGTH) return "too_short";
  if (characterCount(trimmed) > NAME_MAX_LENGTH) return "too_long";
  return null;
}

export function emailRule(email: string): EmailRule | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return "required";
  if (characterCount(normalized) > EMAIL_MAX_LENGTH) return "too_long";
  if (!EMAIL_SHAPE.test(normalized)) return "invalid";
  return null;
}

export function consentRule(consent: boolean): ConsentRule | null {
  return consent ? null : "required";
}
