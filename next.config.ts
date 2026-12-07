import type { NextConfig } from "next";

// The prototype renders from a browser-side demo store, so Cache Components / Partial
// Prefetching (which want server data behind <Suspense>) are turned off.
const nextConfig: NextConfig = {
  reactCompiler: true,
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
