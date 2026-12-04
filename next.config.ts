import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";
const isHttpsSite = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

// The browser only ever talks to this origin: Supabase calls happen in server actions and
// route handlers, and next/image proxies remote photos through /_next/image, so no
// third-party origin is needed in img-src or connect-src.
//
// 'unsafe-inline' in script-src and style-src is required by Next.js: the App Router
// streams its bootstrap data through inline <script> tags and next/image injects inline
// styles. A nonce pipeline would remove the script exception; it is not used here.
// No 'unsafe-eval' is emitted for production.
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "geolocation=(), microphone=(), camera=()" },
];

// CSP is applied in production only so `next dev` (React Refresh uses eval and a HMR
// websocket) is never constrained by the deployed policy.
if (isProduction) {
  securityHeaders.push({ key: "Content-Security-Policy", value: contentSecurityPolicy });
}

// HSTS only when this really is an HTTPS production deployment. No includeSubDomains and
// no preload: both need a domain-wide HTTPS commitment that this configuration cannot make.
if (isProduction && isHttpsSite) {
  securityHeaders.push({ key: "Strict-Transport-Security", value: "max-age=31536000" });
}

const config: NextConfig = {
  // Both photo uploads are Server Actions. Next caps their request body at 1 MB by
  // default, which is below any normal phone photo. 4 MB matches lib/storage.ts and
  // stays under Vercel's 4.5 MB function payload limit.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default config;
