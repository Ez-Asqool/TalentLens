// What the recruiter reads for a failed evaluation (S5-B8, design copy). The backend sends only a
// reason code; technical text never reaches the screen (S5-AC24). An unknown code gets a generic
// safe text (owner decision, 2026-10-24).

export type FailureText = {
  // Short name of the reason: the title of the failed state and part of the failure note.
  title: string;
  explanation: string;
};

const FAILURE_TEXTS: Record<string, FailureText> = {
  ai_unavailable: {
    title: "AI service unavailable",
    explanation: "The AI service didn’t respond. No result was saved. Try again in a few minutes.",
  },
  invalid_result: {
    title: "Could not produce a valid result",
    explanation: "The AI’s answer couldn’t be used. No result was saved. Try again.",
  },
  timed_out: {
    title: "Timed out",
    explanation: "The evaluation took too long and was stopped. No result was saved. Try again.",
  },
};

export const UNKNOWN_FAILURE_TEXT: FailureText = {
  title: "Unexpected error",
  explanation: "No result was saved. Try again.",
};

export function failureText(reasonCode: string | null): FailureText {
  if (reasonCode === null || !Object.hasOwn(FAILURE_TEXTS, reasonCode)) return UNKNOWN_FAILURE_TEXT;
  return FAILURE_TEXTS[reasonCode];
}
