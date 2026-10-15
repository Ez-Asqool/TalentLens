// Where the auth screens and the recruiter pages send the user (S1-B3, S1-B7, S1-E1).

export const DASHBOARD_PATH = "/roles";
export const LOGIN_PATH = "/login";
export const SIGNUP_PATH = "/signup";

export const NEXT_PARAM = "next";
export const REASON_PARAM = "reason";
export const EXPIRED_REASON = "expired";

const AUTH_PATHS = [LOGIN_PATH, SIGNUP_PATH];
// Any origin works as the base: what matters is that parsing does not leave it.
const SAME_ORIGIN_BASE = "http://localhost";
const LAST_CONTROL_CHARACTER = 0x1f;
const DELETE_CHARACTER = 0x7f;

// Browsers drop tabs and newlines while parsing a URL, so "/\t/evil.example" would become
// "//evil.example", another site. Such values are refused before parsing.
function hasControlCharacterOrWhitespace(value: string): boolean {
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code <= LAST_CONTROL_CHARACTER || code === DELETE_CHARACTER) return true;
  }
  return /\s/.test(value);
}

// The page to open after logging in. Only a path inside this app is accepted, so a link such as
// /login?next=https://evil.example cannot send the user to another site.
export function safeNextPath(next: string | undefined): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    hasControlCharacterOrWhitespace(next)
  ) {
    return DASHBOARD_PATH;
  }

  // Second check: parse it the way the browser will, and keep it only if it stays on this site.
  let parsed: URL;
  try {
    parsed = new URL(next, SAME_ORIGIN_BASE);
  } catch {
    return DASHBOARD_PATH;
  }
  if (parsed.origin !== SAME_ORIGIN_BASE) return DASHBOARD_PATH;
  if (AUTH_PATHS.includes(parsed.pathname)) return DASHBOARD_PATH;
  // The parsed parts, not the raw string, so what is checked is what is used.
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

// The login address for a protected page, so the user returns to it after logging in (S1-AC7).
export function loginPathFor(returnPath: string, options: { expired?: boolean } = {}): string {
  const query = new URLSearchParams();
  if (options.expired) query.set(REASON_PARAM, EXPIRED_REASON);
  if (returnPath !== DASHBOARD_PATH) query.set(NEXT_PARAM, returnPath);
  const queryText = query.toString();
  return queryText ? `${LOGIN_PATH}?${queryText}` : LOGIN_PATH;
}

// The address the user is on now, with its query (filters later live there, S4-B18).
export function currentPathWithQuery(): string {
  return `${window.location.pathname}${window.location.search}`;
}

// Reads one value of a page's searchParams prop.
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
