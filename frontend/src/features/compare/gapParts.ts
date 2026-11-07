import { GAP_SUBJECT_MAX_LENGTH } from "@/lib/constants";

// A gap as the comparison shows it: a short subject chip and the rest, or the whole text when it
// has no subject. Display only: the stored text is not changed (S7-B22, D-78).
export type GapParts = { subject: string | null; detail: string };

const SUBJECT_SEPARATOR = ": ";

// "PostgreSQL: No production use" has the subject "PostgreSQL". The text before the first ": "
// must be 1 to GAP_SUBJECT_MAX_LENGTH characters and some text must follow it; anything else
// (an eval-v1 sentence, "Note:no space", a long opening clause) is shown whole.
export function gapParts(gap: string): GapParts {
  const separatorIndex = gap.indexOf(SUBJECT_SEPARATOR);
  if (separatorIndex === -1) return { subject: null, detail: gap };
  const subject = gap.slice(0, separatorIndex).trim();
  const detail = gap.slice(separatorIndex + SUBJECT_SEPARATOR.length).trim();
  const isSubjectShort = subject.length >= 1 && subject.length <= GAP_SUBJECT_MAX_LENGTH;
  if (!isSubjectShort || detail === "") return { subject: null, detail: gap };
  return { subject, detail };
}
