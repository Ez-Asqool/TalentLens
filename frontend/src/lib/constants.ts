// Constants from the Constants table of docs/specs.md, with the same names and values.
// The backend (backend/app/core/constants.py) is the authority; these exist for the UI only.
// Only the constants the frontend uses so far are listed. constants.test.ts compares them with
// the table, so a change there must be made here too.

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
// The recruiter's full name at Sign up, counted in characters after trimming (S1-B16, D-66).
export const RECRUITER_NAME_MIN_LENGTH = 2;
export const RECRUITER_NAME_MAX_LENGTH = 80;
// The dashboard greeting, by the browser's local hour (S1-B18, D-66).
export const GREETING_MORNING_START_HOUR = 5;
export const GREETING_AFTERNOON_START_HOUR = 12;
export const GREETING_EVENING_START_HOUR = 18;

// Spec 2. Roles and criteria.
export const DEFAULT_MAX_APPLICATIONS = 50;
export const MAX_APPLICATIONS_LIMIT = 100;
// The lowest quick value of Maximum applications; the others are the default and the limit.
export const MAX_APPLICATIONS_QUICK_LOW = 25;
export const MAX_ROLES_PER_USER = 5;
export const ROLE_NEARLY_FULL_REMAINING = 5;
export const ROLE_TITLE_MIN_LENGTH = 2;
export const ROLE_TITLE_MAX_LENGTH = 250;
export const ROLE_DESCRIPTION_MIN_LENGTH = 20;
export const ROLE_DESCRIPTION_MAX_LENGTH = 5000;
export const MAX_SKILLS_PER_LIST = 20;
export const SKILL_MAX_LENGTH = 150;
export const MAX_EXPERIENCE_YEARS = 60;
export const MAX_CUSTOM_CRITERIA = 10;
export const CUSTOM_CRITERION_NAME_MAX_LENGTH = 150;
export const CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH = 550;
// Lines of the role page's Description card shown before "Show more" when the cards are stacked
// (below 960px), where no Public link card sits beside it (D-89).
export const ROLE_DESCRIPTION_STACKED_LINES = 6;

// Spec 3. Public application form.
export const MAX_CV_SIZE_MB = 5;
export const MAX_CV_PAGES = 10;
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;

// Spec 4. Candidates (recruiter view).
export const STATUS_REFRESH_INTERVAL_SECONDS = 5;
export const LIST_REFRESH_INTERVAL_SECONDS = 30;
export const CV_LINK_EXPIRY_MINUTES = 5;
export const MIN_SCORE = 0;
export const MAX_SCORE = 100;

// Spec 5. Evaluation. The fit thresholds are backend only: the backend sends the fit label (D-22).
export const MAX_EVALUATIONS_PER_CANDIDATE = 5;

// Spec 7. Comparison.
export const MIN_COMPARE_CANDIDATES = 2;
export const MAX_COMPARE_CANDIDATES = 4;
export const COMPARE_STRENGTHS_VISIBLE = 3;
export const GAP_SUBJECT_MAX_LENGTH = 40;

// Shared interface rules. Toasts (UI-B9, D-70). TOAST_LIFETIME_SECONDS is the single source of
// truth for the lifetime and the progress bar; the token --tl-dur-toast only documents the design.
export const TOAST_ENTER_MILLISECONDS = 280;
export const TOAST_LIFETIME_SECONDS = 10;
export const MAX_VISIBLE_TOASTS = 3;

// Shared interface rules. How long a Copy link button says it copied (owner decision, CR-10).
export const COPIED_FEEDBACK_MILLISECONDS = 2400;

// Shared interface rules. The app shell's sidebar (UI-B2, UI-B3, D-71).
export const SIDEBAR_PEEK_OPEN_DELAY_MILLISECONDS = 120;
export const SIDEBAR_PEEK_CLOSE_DELAY_MILLISECONDS = 250;
export const SIDEBAR_MAX_VERSIONS = 5;

// Shared interface rules. The shared Select: letters typed within this time form one search (D-86).
export const SELECT_TYPEAHEAD_RESET_MILLISECONDS = 500;
