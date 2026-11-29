import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSentryConfig(nextConfig, {
  org: "codesistency-gs",
  project: "repwise",
  // Build-time secret for source map upload; without it the build still works, just no upload
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  // Send browser events through /monitoring so ad-blockers don't drop them
  tunnelRoute: "/monitoring",
  silent: !process.env.CI,
});
