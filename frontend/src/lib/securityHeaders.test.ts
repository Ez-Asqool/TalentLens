import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { CSP_REPORT_ONLY_HEADER, contentSecurityPolicy, originOf } from "./securityHeaders";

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

  it("sends the policy as Report-Only, never enforcing yet", async () => {
    const headers = await headersOfEveryPage();

    expect(headers.has(CSP_REPORT_ONLY_HEADER)).toBe(true);
    expect(headers.has("Content-Security-Policy")).toBe(false);
  });

  it("builds connect-src and frame-src from the public variables", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", API_URL);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);

    const policy = (await headersOfEveryPage()).get(CSP_REPORT_ONLY_HEADER) ?? "";

    expect(directive(policy, "connect-src")).toBe(
      "connect-src 'self' https://talentlens-api.onrender.com https://abcdefghijklmnop.supabase.co",
    );
    expect(directive(policy, "frame-src")).toBe("frame-src https://abcdefghijklmnop.supabase.co");
    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(policy, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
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

  it("leaves out upgrade-insecure-requests, which a Report-Only policy cannot use", () => {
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
