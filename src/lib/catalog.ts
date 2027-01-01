import "server-only";
import { cacheTag } from "next/cache";
import type { ArticleViewData } from "@/components/article-view";
import type { CourseViewData } from "@/components/course-view";
import { articleSummary } from "@/lib/content";
import { createSupabasePublicClient } from "@/lib/supabase/public";

export type CatalogCourse = {
  id: string;
  slug: string;
  title: string;
  audience: string;
  price_agorot: number | null;
  lessonCount: number;
};

export type PublicCourse = CourseViewData & { slug: string };

// Reads go through the session-less client, so RLS returns published rows only and the result
// depends on no user: safe to cache. Admin actions expire the 'content' tag (contentChanged()).
// A query error throws rather than returning empty, so a failed read is never cached as "nothing published".

/** Published courses in display order, with the number of published lessons in each. */
export async function getPublishedCourses(): Promise<CatalogCourse[]> {
  "use cache";
  cacheTag("content");
  const supabase = createSupabasePublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("courses")
    .select("id, slug, title, audience, price_agorot, lessons(count)")
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error(`catalog: courses read failed: ${error.message}`);
  return data.map(({ lessons, ...c }) => ({ ...c, lessonCount: lessons[0]?.count ?? 0 }));
}

/** One published course by slug, with its published lesson titles in order. Null when there is none. */
export async function getPublishedCourse(slug: string): Promise<PublicCourse | null> {
  "use cache";
  cacheTag("content");
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("courses")
    .select("slug, title, audience, description, price_agorot, lessons(id, title)")
    .eq("slug", slug)
    .order("sort_order", { referencedTable: "lessons" })
    .order("created_at", { referencedTable: "lessons" })
    .maybeSingle();
  if (error) throw new Error(`catalog: course read failed: ${error.message}`);
  return data;
}

/** Published courses that have published lessons, with the lessons in order: what a free trial can pick from. */
export async function getTrialCourses() {
  "use cache";
  cacheTag("content");
  const supabase = createSupabasePublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("courses")
    .select("id, slug, title, lessons(id, slug, title)")
    .order("sort_order")
    .order("created_at")
    .order("sort_order", { referencedTable: "lessons" })
    .order("created_at", { referencedTable: "lessons" });
  if (error) throw new Error(`catalog: trial courses read failed: ${error.message}`);
  return data.filter((c) => c.lessons.length > 0);
}

export type ArticleCard = {
  slug: string;
  title: string;
  summary: string;
  cover_path: string | null;
  cover_alt: string;
  published_at: string | null;
};

/** Published articles, newest first. The summary is computed here, so the list never ships the bodies. */
export async function getPublishedArticles(): Promise<ArticleCard[]> {
  "use cache";
  cacheTag("content");
  const supabase = createSupabasePublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("articles")
    .select("slug, title, summary, body, cover_path, cover_alt, published_at")
    .order("published_at", { ascending: false });
  if (error) throw new Error(`catalog: articles read failed: ${error.message}`);
  return data.map(({ body, summary, ...a }) => ({ ...a, summary: articleSummary(summary, body) }));
}

export type PublicArticle = ArticleViewData & { slug: string; summary: string };

/** One published article by slug. Null when there is none. */
export async function getPublishedArticle(slug: string): Promise<PublicArticle | null> {
  "use cache";
  cacheTag("content");
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("articles")
    .select("slug, title, summary, body, cover_path, cover_alt, published_at")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`catalog: article read failed: ${error.message}`);
  return data && { ...data, summary: articleSummary(data.summary, data.body) };
}

/** Published course and article addresses with their last change, for the sitemap. */
export async function getSitemapContent(): Promise<{ courses: SitemapRow[]; articles: SitemapRow[] }> {
  "use cache";
  cacheTag("content");
  const supabase = createSupabasePublicClient();
  if (!supabase) return { courses: [], articles: [] };
  const [courses, articles] = await Promise.all([
    supabase.from("courses").select("slug, updated_at").order("sort_order"),
    supabase.from("articles").select("slug, updated_at").order("published_at", { ascending: false }),
  ]);
  const error = courses.error ?? articles.error;
  if (error) throw new Error(`catalog: sitemap read failed: ${error.message}`);
  return { courses: courses.data ?? [], articles: articles.data ?? [] };
}

type SitemapRow = { slug: string; updated_at: string };
