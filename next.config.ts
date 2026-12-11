import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { staleTimes: { dynamic: 30 } },
  outputFileTracingIncludes: {
    "/*": ["./certs/supabase-root.crt"],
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
