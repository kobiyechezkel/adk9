import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

/** Private areas stay out of search results; they also require a login (proxy) and say noindex. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/learn", "/account", "/checkout"] },
    sitemap: `${await siteUrl()}/sitemap.xml`,
  };
}
