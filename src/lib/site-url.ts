import "server-only";
import { headers } from "next/headers";

/** Absolute site URL: NEXT_PUBLIC_SITE_URL, or the request's own host. Used for auth email links and the upload origin check. */
export async function siteUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

/**
 * metadataBase for canonical and Open Graph URLs: NEXT_PUBLIC_SITE_URL when it parses, else null (relative
 * URLs are then left out). A malformed value must not throw in the root layout and take every page down.
 */
export function metadataBaseUrl(): URL | null {
  const value = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return value && URL.canParse(value) ? new URL(value) : null;
}
