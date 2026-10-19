// The English-only rule for text fields (D-28, S2-B14): every letter must be Latin script.
// Digits, spaces, punctuation and symbols are not letters and always pass; accented Latin
// letters ("é", "ñ") pass. The backend checks the same rule (core/latin_script.py).
const NON_LATIN_LETTER = /[^\P{L}\p{Script=Latin}]/u;

export function containsNonLatinLetter(text: string): boolean {
  return NON_LATIN_LETTER.test(text);
}
