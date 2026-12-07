import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  // Cache Components is off: almost every page in Hubi is per-user (session, language cookie),
  // so the classic dynamic rendering model is simpler and fits better.
  cacheComponents: false,
  images: {
    // Allow next/image to resize uploaded images (smaller downloads on slow connections).
    localPatterns: [{ pathname: "/api/image/**", search: "" }],
  },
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
