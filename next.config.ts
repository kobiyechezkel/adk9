import type { NextConfig } from "next";

// Article covers come from the public article-images bucket. No entry without a valid Supabase URL
// (a malformed value must not fail the build).
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const coverHost = supabaseUrl && URL.canParse(supabaseUrl) ? new URL(supabaseUrl) : null;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: coverHost
      ? [
          {
            protocol: coverHost.protocol.replace(":", "") as "http" | "https",
            hostname: coverHost.hostname,
            port: coverHost.port,
            pathname: "/storage/v1/object/public/article-images/**",
          },
        ]
      : [],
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
