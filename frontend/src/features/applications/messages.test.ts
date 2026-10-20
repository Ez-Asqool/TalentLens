import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { cvMessage, emailMessage, submitFailure } from "./messages";

const FILE_NAME = "Maya_CV.pdf";

function serverError(code: string, fields: { field: string; rule: string }[] = []): ApiError {
  return new ApiError("unexpected", fields, code);
}

describe("submitFailure", () => {
  it("maps the closed link and the rate limit", () => {
    expect(submitFailure(serverError("role_closed"), FILE_NAME)).toEqual({ kind: "closed" });
    expect(submitFailure(serverError("rate_limited"), FILE_NAME)).toEqual({ kind: "rateLimited" });
  });

  it.each([
    ["cv_missing", { kind: "missing" }],
    ["cv_too_many_files", { kind: "multiple" }],
    ["cv_too_large", { kind: "tooLarge", fileName: FILE_NAME }],
    ["cv_not_pdf", { kind: "notPdf", fileName: FILE_NAME }],
    ["cv_not_english", { kind: "notEnglish" }],
    ["cv_too_many_pages", { kind: "tooManyPages" }],
    ["cv_protected_or_damaged", { kind: "protectedOrDamaged" }],
    ["cv_too_little_text", { kind: "tooLittleText" }],
    ["cv_unreadable", { kind: "unreadable" }],
  ])("maps %s to its CV problem, with the file name from the browser", (code, problem) => {
    expect(submitFailure(serverError(code), FILE_NAME)).toEqual({ kind: "cv", problem });
  });

  it("places field rules next to their fields", () => {
    const error = serverError("validation_failed", [
      { field: "name", rule: "english_only" },
      { field: "email", rule: "too_long" },
      { field: "consent", rule: "required" },
    ]);

    expect(submitFailure(error, FILE_NAME)).toEqual({
      kind: "fields",
      rules: { name: "english_only", email: "too_long", consent: "required" },
    });
  });

  it.each([
    ["a body that was not a form", serverError("validation_failed", [{ field: "body", rule: "invalid" }])],
    ["an unknown code", serverError("something_new")],
    ["an internal error", serverError("internal_error")],
    ["an unavailable service", new ApiError("service_unavailable", [], "service_unavailable")],
    ["a network failure", new ApiError("network")],
    ["any other error", new Error("boom")],
  ])("treats %s as unexpected", (_, error) => {
    expect(submitFailure(error, FILE_NAME)).toEqual({ kind: "unexpected" });
  });
});

describe("messages", () => {
  it("names the file in the size and type messages, and states the limits", () => {
    expect(cvMessage({ kind: "tooLarge", fileName: FILE_NAME })).toBe(
      "“Maya_CV.pdf” is larger than 5 MB. Please choose a PDF of 5 MB or less.",
    );
    expect(cvMessage({ kind: "notPdf", fileName: "cv.docx" })).toBe(
      "“cv.docx” isn’t a PDF. Please choose your CV as a PDF file.",
    );
    expect(cvMessage({ kind: "tooManyPages" })).toBe(
      "Your CV has more than 10 pages. Please upload a PDF of 10 pages or fewer.",
    );
  });

  it("shows the invalid-address message for a too long address", () => {
    expect(emailMessage("too_long")).toBe("Enter a valid email address, like name@example.com.");
  });
});
