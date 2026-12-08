import type { NextConfig } from "next";

// The browser talks to the API through this same-origin proxy so the session cookie stays
// first-party and no CORS preflight is needed. API_ORIGIN overrides it (on Render's free plan, the API's
// public URL); API_HOSTPORT is a private-network host:port. Read at build time (rewrites are compiled
// into the build). src/proxy.ts adds the shared PROXY_SECRET key to these requests.
const API_ORIGIN =
  process.env.API_ORIGIN ?? (process.env.API_HOSTPORT ? `http://${process.env.API_HOSTPORT}` : "http://localhost:4000");

const nextConfig: NextConfig = {
  // @stakeclone/ui ships TypeScript source; Next compiles it.
  transpilePackages: ["@stakeclone/ui"],
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/v1/:path*", destination: `${API_ORIGIN}/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
