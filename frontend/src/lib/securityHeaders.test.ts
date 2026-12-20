import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import {
  CSP_HEADER,
  CSP_REPORT_ONLY_HEADER,
  contentSecurityPolicy,
  originOf,
  securityHeaders,
} from "./securityHeaders";

const API_URL = "https://talentlens-api.onrender.com/";
const SUPABASE_URL = "https://abcdefghijklmnop.supabase.co";

async function headersOfEveryPage(): Promise<Map<string, string>> {
  const rules = (await nextConfig.headers?.()) ?? [];
  expect(rules).toHaveLength(1);
  expect(rules[0].source).toBe("/(.*)");
  return new Map(rules[0].headers.map((header) => [header.key, header.value]));
}

function directive(policy: string, name: string): string | undefined {
  return policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("next.config headers (docs/deployment.md section 4.3)", () => {
  it("sends the enforced headers on every page", async () => {
    const headers = await headersOfEveryPage();

    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
  });

  it("enforces the policy outside development, with no Report-Only copy (D-96)", async () => {
    const headers = await headersOfEveryPage();

    expect(CSP_HEADER).toBe("Content-Security-Policy");
    expect(headers.has(CSP_HEADER)).toBe(true);
    expect(headers.has(CSP_REPORT_ONLY_HEADER)).toBe(false);
  });

  it("builds connect-src and frame-src from the public variables", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", API_URL);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);

    const policy = (await headersOfEveryPage()).get(CSP_HEADER) ?? "";

    expect(directive(policy, "connect-src")).toBe(
      "connect-src 'self' https://talentlens-api.onrender.com https://abcdefghijklmnop.supabase.co",
    );
    expect(directive(policy, "frame-src")).toBe("frame-src https://abcdefghijklmnop.supabase.co");
    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(policy, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
  });
});

describe("securityHeaders", () => {
  it("keeps the policy Report-Only in development, with the same policy text (D-96)", () => {
    const environment = { apiUrl: API_URL, supabaseUrl: SUPABASE_URL, isDevelopment: true };
    const headers = new Map(securityHeaders(environment).map((header) => [header.key, header.value]));

    expect(headers.has(CSP_HEADER)).toBe(false);
    expect(headers.get(CSP_REPORT_ONLY_HEADER)).toBe(contentSecurityPolicy(environment));
  });

  it("sends the production policy unchanged under the enforcing name (D-96)", () => {
    const environment = { apiUrl: API_URL, supabaseUrl: SUPABASE_URL, isDevelopment: false };
    const headers = new Map(securityHeaders(environment).map((header) => [header.key, header.value]));

    expect(headers.get(CSP_HEADER)).toBe(
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' blob: data:; font-src 'self'; " +
        "connect-src 'self' https://talentlens-api.onrender.com https://abcdefghijklmnop.supabase.co; " +
        "frame-src https://abcdefghijklmnop.supabase.co; object-src 'none'; base-uri 'self'; " +
        "form-action 'self'; frame-ancestors 'none'",
    );
  });
});

describe("contentSecurityPolicy", () => {
  it("adds 'unsafe-eval' in development only", () => {
    const development = contentSecurityPolicy({
      apiUrl: API_URL,
      supabaseUrl: SUPABASE_URL,
      isDevelopment: true,
    });

    expect(directive(development, "script-src")).toBe("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
  });

  it("falls back to 'self' and no frame source when the variables are missing", () => {
    const policy = contentSecurityPolicy({
      apiUrl: undefined,
      supabaseUrl: "not a url",
      isDevelopment: false,
    });

    expect(directive(policy, "connect-src")).toBe("connect-src 'self'");
    expect(directive(policy, "frame-src")).toBe("frame-src 'none'");
  });

  it("leaves out upgrade-insecure-requests, as in the policy checked in production (D-96)", () => {
    const policy = contentSecurityPolicy({
      apiUrl: API_URL,
      supabaseUrl: SUPABASE_URL,
      isDevelopment: false,
    });

    expect(policy).not.toContain("upgrade-insecure-requests");
  });
});

describe("originOf", () => {
  it("keeps the scheme, host, and port only", () => {
    expect(originOf("http://localhost:8000/")).toBe("http://localhost:8000");
    expect(originOf("https://x.supabase.co/auth/v1")).toBe("https://x.supabase.co");
  });
});
