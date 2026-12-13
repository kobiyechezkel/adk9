import "server-only";
import { cacheTag } from "next/cache";
import { logError } from "@/lib/admin-content";
import { createSupabasePublicClient } from "@/lib/supabase/public";

/** Throws on a read error, so an outage is never cached as "no articles". */
async function publishedArticleCount(): Promise<number> {
  "use cache";
  cacheTag("content");
  const supabase = createSupabasePublicClient();
  if (!supabase) return 0;
  const { count, error } = await supabase.from("articles").select("id", { count: "exact", head: true });
  if (error) throw new Error(`content-flags: articles count failed: ${error.message}`);
  return count ?? 0;
}

/**
 * Which nav sections have published content (CLAUDE.md: show a section only once it has some).
 * Every page's header calls this, so a failed read at request time hides the section instead of failing the page.
 * At build time Next 16 still treats the thrown cached call as a prerender error and fails the build, so the
 * fallback is never baked into a static page (checked 2026-12-13 with a forced outage). Background regeneration
 * is assumed to behave the same and keep the stale page; not tested.
 * Student stories have no table yet (Sprint 2, #7).
 */
export async function getPublishedContentFlags() {
  const articles = await publishedArticleCount().catch((error) => {
    logError("contentFlags", "articles", error);
    return 0;
  });
  return { hasArticles: articles > 0, hasStories: false };
}
