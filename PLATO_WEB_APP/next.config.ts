import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  // Allow multipart form overhead in addition to the 5 MB questions PDF.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  serverExternalPackages: ["unpdf"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Pin the root: a stray lockfile in a parent folder confuses detection.
    root: path.resolve(__dirname),
    rules: {
      // Let Next process CSS Modules (including :global selectors) directly.
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
