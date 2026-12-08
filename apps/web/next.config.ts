import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @stakeclone/ui ships TypeScript source; Next compiles it.
  transpilePackages: ["@stakeclone/ui"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
