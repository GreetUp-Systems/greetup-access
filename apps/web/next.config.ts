import { join } from "node:path";

import type { NextConfig } from "next";

// Read at build time (SPEC-013 §5, D-32). Only when it is set: the end-to-end build leaves it out.
const appEnv = process.env.APP_ENV;

if (process.env.NEXT_PUBLIC_E2E_SESSION && (appEnv === "staging" || appEnv === "production")) {
  throw new Error("NEXT_PUBLIC_E2E_SESSION must be empty in a hosted environment.");
}

const config: NextConfig = {
  reactStrictMode: true,
  // The dev badge would show up in the captures compared with Figma.
  devIndicators: false,
  // The design system ships TypeScript and CSS Modules sources.
  transpilePackages: ["@access/ui"],
  // The image carries only what the server uses (apps/web/Dockerfile).
  ...(process.env.STANDALONE_BUILD === "1"
    ? {
        output: "standalone" as const,
        outputFileTracingRoot: join(process.cwd(), "../.."),
      }
    : {}),
  // Staging is open to anyone with the link, but stays out of the search engines (T13).
  ...(appEnv === "staging"
    ? {
        headers: () =>
          Promise.resolve([
            { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
          ]),
      }
    : {}),
};

export default config;
