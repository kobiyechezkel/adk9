import "server-only";
import { cacheTag } from "next/cache";
import type { CourseViewData } from "@/components/course-view";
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
