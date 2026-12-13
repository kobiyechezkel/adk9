import type { MetadataRoute } from "next";
import { getSitemapContent } from "@/lib/catalog";
import { siteUrl } from "@/lib/site-url";

const STATIC = ["/", "/about", "/courses", "/free", "/contact", "/training-assessment", "/privacy", "/terms", "/plans"];

/**
 * Public routes plus published courses and articles (design §7). Sitemap URLs must be absolute, and production
 * has no NEXT_PUBLIC_SITE_URL yet, so siteUrl() falls back to the request host; that makes this handler
 * request-time, while the content read stays cached under the 'content' tag.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [base, { courses, articles }] = await Promise.all([siteUrl(), getSitemapContent()]);
  return [
    ...STATIC.map((path) => ({ url: `${base}${path === "/" ? "" : path}` })),
    ...(articles.length ? [{ url: `${base}/articles` }] : []),
    ...courses.map((c) => ({ url: `${base}/courses/${c.slug}`, lastModified: c.updated_at })),
    ...articles.map((a) => ({ url: `${base}/articles/${a.slug}`, lastModified: a.updated_at })),
  ];
}
