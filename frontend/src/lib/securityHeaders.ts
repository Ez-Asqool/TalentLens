// Response headers for every page (docs/deployment.md section 4.3, used by next.config.ts).
// The Content-Security-Policy is enforced outside development (D-96). The dev server keeps
// it Report-Only, because its tooling (hot reload, the error overlay) was never checked
// against an enforcing policy.

export type ResponseHeader = { key: string; value: string };

type HeaderEnvironment = {
  apiUrl: string | undefined;
  supabaseUrl: string | undefined;
  isDevelopment: boolean;
};

export const CSP_HEADER = "Content-Security-Policy";
export const CSP_REPORT_ONLY_HEADER = "Content-Security-Policy-Report-Only";

// The origin of a configured URL, or nothing when the value is missing or not a URL: a
// local build without the variables then gets a policy with 'self' only, never a crash.
export function originOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}

function sources(...origins: (string | undefined)[]): string {
  return origins.filter((origin): origin is string => Boolean(origin)).join(" ");
}

// connect-src: the backend (every lib/api call and the public upload) and Supabase Auth.
// frame-src: the CV viewer's signed storage link (D-53). 'unsafe-inline' is what Next.js
// needs without nonces; 'unsafe-eval' only in development (React's debugging), as the
// Next.js CSP guide says. upgrade-insecure-requests is left out: the enforced policy is the
// one the owner checked in production (D-96), and browsers ignore it in development's
// Report-Only policy.
export function contentSecurityPolicy(environment: HeaderEnvironment): string {
  const backend = originOf(environment.apiUrl);
  const supabase = originOf(environment.supabaseUrl);
  const scriptSources = sources(
    "'self'",
    "'unsafe-inline'",
    environment.isDevelopment ? "'unsafe-eval'" : undefined,
  );
  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src ${sources("'self'", backend, supabase)}`,
    `frame-src ${supabase ?? "'none'"}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  return directives.join("; ");
}

export function contentSecurityPolicyHeaderName(isDevelopment: boolean): string {
  return isDevelopment ? CSP_REPORT_ONLY_HEADER : CSP_HEADER;
}

// X-Frame-Options DENY is safe because no page of the app is framed anywhere (the only
// iframe is the CV viewer, which frames Supabase Storage). Permissions-Policy turns off
// what the app never uses.
export function securityHeaders(environment: HeaderEnvironment): ResponseHeader[] {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    {
      key: contentSecurityPolicyHeaderName(environment.isDevelopment),
      value: contentSecurityPolicy(environment),
    },
  ];
}

// Read when Next.js loads its config (build and start), from the public variables the
// app already uses (lib/api/backendUrl.ts, lib/supabase/client.ts).
export function securityHeadersFromEnvironment(): ResponseHeader[] {
  return securityHeaders({
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    isDevelopment: process.env.NODE_ENV === "development",
  });
}
