import { ApiError } from "@/lib/api/errors";
import { MAX_CV_PAGES, MAX_CV_SIZE_MB, NAME_MAX_LENGTH, NAME_MIN_LENGTH } from "@/lib/constants";
import type { ChooseTimeProblem } from "./fileChecks";
import type { ConsentRule, EmailRule, NameRule } from "./validation";

// The texts of the public application page (Copy table of
// docs/design/Public Application Screens.dc.html), and how backend answers map to them.

export const COPY = {
  tabTitle: "Apply",
  aboutRole: "About this role",
  applyNow: "Apply now",
  readyToApply: "Ready to apply?",
  formHeading: "Apply for this role",
  formNote: "All fields are required.",
  nameLabel: "Full name",
  nameHelper: `${NAME_MIN_LENGTH} to ${NAME_MAX_LENGTH} characters, English letters.`,
  emailLabel: "Email",
  cvLabel: "CV",
  cvHelper: `PDF only, up to ${MAX_CV_SIZE_MB} MB and ${MAX_CV_PAGES} pages.`,
  dropArea: "Drag your CV here, or",
  dropAreaDragging: "Release to add your CV",
  choosePdf: "Choose PDF",
  remove: "Remove",
  // S3-AC26: AI processing, the recruiter decides.
  consent:
    "I agree that my application, including my CV, is processed by an AI system to help the recruiter review it. The recruiter makes the final decision.",
  submit: "Submit application",
  submitting: "Submitting",
  submittingForScreenReaders: "Submitting application",
  rateLimited: "Too many attempts. Try again later.",
  unexpectedTitle: "Something went wrong",
  unexpectedText:
    "Your application wasn’t submitted, so trying again won’t send it twice. Everything you entered is still here.",
  tryAgain: "Try again",
  // The role information could not be loaded (S3-B13): the form stays, locked.
  roleErrorTitle: "Role information couldn’t be loaded",
  roleErrorText: "The connection was interrupted before the role arrived. Nothing has been lost.",
  retry: "Retry",
  formNoteLocked: "You can apply once the role information has loaded.",
  successTitle: "Application received",
  closedTitle: "This role isn’t accepting applications",
  closedText:
    "Applications can’t be submitted with this link. If someone invited you to apply, contact them directly.",
  loading: "Loading",
  // The hidden busy h1 of the loading state (UI-B10, design frame A01).
  loadingTitle: "Loading the application form",
} as const;

export function successText(roleTitle: string): string {
  return `Thank you for applying for ${roleTitle}. You can close this page.`;
}

export function removeLabel(fileName: string): string {
  return `${COPY.remove} ${fileName}`;
}

export function fileChosenAnnouncement(fileName: string): string {
  return `${fileName} chosen.`;
}

export function fileRemovedAnnouncement(fileName: string): string {
  return `${fileName} removed.`;
}

export function summaryText(fieldCount: number): string {
  return fieldCount === 1
    ? "1 field needs changes before you can submit."
    : `${fieldCount} fields need changes before you can submit.`;
}

const NAME_MESSAGES: Record<NameRule, string> = {
  required: "Enter your full name.",
  english_only: "Please enter your name using English letters.",
  too_short: `Your name must be at least ${NAME_MIN_LENGTH} characters.`,
  too_long: `Your name must be ${NAME_MAX_LENGTH} characters or fewer.`,
};

const INVALID_EMAIL = "Enter a valid email address, like name@example.com.";
const EMAIL_MESSAGES: Record<EmailRule, string> = {
  required: "Enter your email address.",
  invalid: INVALID_EMAIL,
  // The design has no message of its own for a too long address (owner decision).
  too_long: INVALID_EMAIL,
};

const CONSENT_MESSAGES: Record<ConsentRule, string> = {
  required: "Please check the box to agree before you submit.",
};

export function nameMessage(rule: NameRule): string {
  return NAME_MESSAGES[rule];
}

export function emailMessage(rule: EmailRule): string {
  return EMAIL_MESSAGES[rule];
}

export function consentMessage(rule: ConsentRule): string {
  return CONSENT_MESSAGES[rule];
}

// Every CV problem the page can show: the browser's choose-time checks and the server's codes.
export type CvProblem =
  | ChooseTimeProblem
  | { kind: "missing" }
  | { kind: "notEnglish" }
  | { kind: "tooManyPages" }
  | { kind: "protectedOrDamaged" }
  | { kind: "tooLittleText" }
  | { kind: "unreadable" };

export function cvMessage(problem: CvProblem): string {
  switch (problem.kind) {
    case "missing":
      return "Choose your CV as a PDF.";
    case "multiple":
      return "Only one file is allowed. Please upload a single PDF.";
    case "tooLarge":
      return `“${problem.fileName}” is larger than ${MAX_CV_SIZE_MB} MB. Please choose a PDF of ${MAX_CV_SIZE_MB} MB or less.`;
    case "notPdf":
      return `“${problem.fileName}” isn’t a PDF. Please choose your CV as a PDF file.`;
    case "notEnglish":
      return "Only English CVs are accepted. Please upload your CV in English.";
    case "tooManyPages":
      return `Your CV has more than ${MAX_CV_PAGES} pages. Please upload a PDF of ${MAX_CV_PAGES} pages or fewer.`;
    case "protectedOrDamaged":
      return "This PDF couldn’t be opened. It may be password-protected or damaged. Please upload a PDF without a password.";
    case "tooLittleText":
      return "This PDF doesn’t have enough readable text. It may be a scan or a photo. Please upload a text-based PDF, for example one saved from a word processor.";
    case "unreadable":
      return "Your CV could not be read. Please submit again, or upload a simpler version of the PDF.";
  }
}

export type ServerFieldRules = { name?: NameRule; email?: EmailRule; consent?: ConsentRule };

// What the page does with a failed submit (architecture.md section 4, Spec 3 codes).
export type SubmitFailure =
  | { kind: "closed" }
  | { kind: "rateLimited" }
  | { kind: "fields"; rules: ServerFieldRules }
  | { kind: "cv"; problem: CvProblem }
  | { kind: "unexpected" };

const NAME_RULES: readonly string[] = ["required", "english_only", "too_short", "too_long"];
const EMAIL_RULES: readonly string[] = ["required", "too_long", "invalid"];

// The server never sends a file name back, so the name comes from the file the page sent.
function cvProblemFromCode(code: string, fileName: string): CvProblem | null {
  switch (code) {
    case "cv_missing":
      return { kind: "missing" };
    case "cv_too_many_files":
      return { kind: "multiple" };
    case "cv_too_large":
      return { kind: "tooLarge", fileName };
    case "cv_not_pdf":
      return { kind: "notPdf", fileName };
    case "cv_not_english":
      return { kind: "notEnglish" };
    case "cv_too_many_pages":
      return { kind: "tooManyPages" };
    case "cv_protected_or_damaged":
      return { kind: "protectedOrDamaged" };
    case "cv_too_little_text":
      return { kind: "tooLittleText" };
    case "cv_unreadable":
      return { kind: "unreadable" };
    default:
      return null;
  }
}

// A validation answer the page can place next to its fields; anything else (for example the
// "body" path of a request that was not a form) is unexpected.
function serverFieldRules(error: ApiError): ServerFieldRules | null {
  const rules: ServerFieldRules = {};
  for (const { field, rule } of error.fields) {
    if (field === "name" && NAME_RULES.includes(rule)) rules.name = rule as NameRule;
    else if (field === "email" && EMAIL_RULES.includes(rule)) rules.email = rule as EmailRule;
    else if (field === "consent" && rule === "required") rules.consent = "required";
    else return null;
  }
  return Object.keys(rules).length > 0 ? rules : null;
}

export function submitFailure(error: unknown, fileName: string): SubmitFailure {
  if (!(error instanceof ApiError) || error.code === null) return { kind: "unexpected" };
  if (error.code === "role_closed") return { kind: "closed" };
  if (error.code === "rate_limited") return { kind: "rateLimited" };
  if (error.code === "validation_failed") {
    const rules = serverFieldRules(error);
    return rules ? { kind: "fields", rules } : { kind: "unexpected" };
  }
  const problem = cvProblemFromCode(error.code, fileName);
  return problem ? { kind: "cv", problem } : { kind: "unexpected" };
}
