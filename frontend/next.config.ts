import type { NextConfig } from "next";
import { securityHeadersFromEnvironment } from "./src/lib/securityHeaders";

// Every page gets the security headers (docs/deployment.md section 4.3).
const ALL_PAGES = "/(.*)";

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: ALL_PAGES, headers: securityHeadersFromEnvironment() }];
  },
};

export default nextConfig;
