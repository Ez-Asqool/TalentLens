import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_REQUIRED_CHARACTER_SETS,
} from "@/lib/constants";

// The Sign up password rules (S1-B11, D-46). Supabase Auth checks them again; these exist so the
// user sees them before submitting. No regular expressions or Unicode classes: only the exact
// characters of PASSWORD_REQUIRED_CHARACTER_SETS count, so "é" is not a letter (S1-E14).

export type PasswordRuleId = "length" | "lowercase" | "uppercase" | "digit" | "symbol";

export type PasswordRuleResult = { id: PasswordRuleId; isMet: boolean };

type PasswordRule = { id: PasswordRuleId; isMetBy: (password: string) => boolean };

// Code points, not UTF-16 units, so an emoji counts as one character.
export function countCharacters(password: string): number {
  return Array.from(password).length;
}

export function countUtf8Bytes(password: string): number {
  return new TextEncoder().encode(password).length;
}

function containsAnyOf(password: string, characters: string): boolean {
  for (const character of password) {
    if (characters.includes(character)) return true;
  }
  return false;
}

// In checklist order (S1-B12).
const PASSWORD_RULES: readonly PasswordRule[] = [
  { id: "length", isMetBy: (password) => countCharacters(password) >= PASSWORD_MIN_LENGTH },
  {
    id: "lowercase",
    isMetBy: (password) => containsAnyOf(password, PASSWORD_REQUIRED_CHARACTER_SETS.lowercase),
  },
  {
    id: "uppercase",
    isMetBy: (password) => containsAnyOf(password, PASSWORD_REQUIRED_CHARACTER_SETS.uppercase),
  },
  {
    id: "digit",
    isMetBy: (password) => containsAnyOf(password, PASSWORD_REQUIRED_CHARACTER_SETS.digit),
  },
  {
    id: "symbol",
    isMetBy: (password) => containsAnyOf(password, PASSWORD_REQUIRED_CHARACTER_SETS.symbol),
  },
];

export function checkPasswordRules(password: string): PasswordRuleResult[] {
  return PASSWORD_RULES.map((rule) => ({ id: rule.id, isMet: rule.isMetBy(password) }));
}

export function meetsAllPasswordRules(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.isMetBy(password));
}

export function isPasswordTooLong(password: string): boolean {
  return countUtf8Bytes(password) > PASSWORD_MAX_LENGTH;
}
