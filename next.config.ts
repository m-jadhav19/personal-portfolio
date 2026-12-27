import type { NextConfig } from "next";
import path from "path";

const isDev = process.env.NODE_ENV === "development";

/** Vercel adds its comment toolbar to preview deployments only. */
const isPreview = process.env.VERCEL_ENV === "preview";
const preview = (sources: string) => (isPreview ? ` ${sources}` : "");

/**
 * Next.js inlines its boot scripts and styles into static pages, so both need
 * 'unsafe-inline'. Everything else is limited to this site, apart from the
 * iTunes artwork and song previews that the music easter egg plays.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Development also needs eval for hot reload, and Vercel's debug analytics scripts.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}${preview("https://vercel.live")}`,
  `style-src 'self' 'unsafe-inline'${preview("https://vercel.live")}`,
  `img-src 'self' data: blob: https://*.mzstatic.com${preview("https://vercel.live https://vercel.com")}`,
  "media-src 'self' https://*.itunes.apple.com",
  `font-src 'self'${preview("https://vercel.live https://assets.vercel.com")}`,
  `frame-src 'self'${preview("https://vercel.live")}`,
  `connect-src 'self'${isDev ? " ws:" : ""}${preview("https://vercel.live wss://ws-us3.pusher.com")}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: path.join(process.cwd()),
  eslint: {
    dirs: ["animations", "app", "components", "content", "hooks", "lib", "scripts"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
