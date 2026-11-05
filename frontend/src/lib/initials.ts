// The first letters of the first and last words of a name, upper case; one letter for a one-word
// name, and empty when the name has no letter. Used by the comparison cards' monograms (D-76).
export function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => /\p{L}/u.exec(word)?.[0] ?? "")
    .filter((letter) => letter !== "");
  if (letters.length === 0) return "";
  return (letters.length > 1 ? letters[0] + letters[letters.length - 1] : letters[0]).toUpperCase();
}
