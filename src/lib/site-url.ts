import "server-only";
import { headers } from "next/headers";

/** Absolute site URL: NEXT_PUBLIC_SITE_URL, or the request's own host. Used for auth email links and the upload origin check. */
export async function siteUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
