import { describe, expect, it } from "vitest";
import { UNKNOWN_FAILURE_TEXT, failureText } from "./failureReasons";

describe("failureText (S5-B8, S5-AC24)", () => {
  it.each([
    ["ai_unavailable", "AI service unavailable", "The AI service didn’t respond. No result was saved. Try again in a few minutes."],
    ["invalid_result", "Could not produce a valid result", "The AI’s answer couldn’t be used. No result was saved. Try again."],
    ["timed_out", "Timed out", "The evaluation took too long and was stopped. No result was saved. Try again."],
  ])("maps %s to its recruiter text", (code, title, explanation) => {
    expect(failureText(code)).toEqual({ title, explanation });
  });

  it.each(["provider_error", "Traceback (most recent call last)", "toString", "__proto__", ""])(
    "gives the generic safe text for an unknown code %j",
    (code) => {
      expect(failureText(code)).toEqual(UNKNOWN_FAILURE_TEXT);
    },
  );

  it("gives the generic safe text when there is no code", () => {
    expect(failureText(null)).toEqual({ title: "Unexpected error", explanation: "No result was saved. Try again." });
  });
});
