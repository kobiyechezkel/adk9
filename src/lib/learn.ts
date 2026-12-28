import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Student reads for /learn. Everything goes through the user's session, so RLS decides what comes back
 * (private.can_read_lesson in the learn_entitlement_access migration). The access check here only
 * chooses what to show; the database is what keeps another student's lesson out.
 * Never call these inside "use cache": the answer depends on the user and the clock.
 */

/** Course id → end of access (null = no end), for the signed-in user's entitlements that are active now. */
export async function activeAccess(userId: string): Promise<Map<string, string | null>> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("entitlements")
    .select("course_id, ends_at")
    .eq("user_id", userId) // RLS lets an admin read every student's rows
    .eq("kind", "purchase") // the RLS rule: only purchases open a whole course
    .not("course_id", "is", null)
    .lte("starts_at", now)
    .or(`ends_at.is.null,ends_at.gt.${now}`);
  if (error) throw new Error(`learn: entitlements read failed: ${error.message}`);
  return mergeAccess(data);
}

/** Several rows for one course: the latest end wins, and no end beats any date. */
export function mergeAccess(rows: { course_id: string | null; ends_at: string | null }[]): Map<string, string | null> {
  const access = new Map<string, string | null>();
  for (const { course_id, ends_at } of rows) {
    if (!course_id) continue;
    if (!access.has(course_id)) access.set(course_id, ends_at);
    else {
      const prev = access.get(course_id)!;
      if (prev !== null && (ends_at === null || Date.parse(ends_at) > Date.parse(prev))) access.set(course_id, ends_at);
    }
  }
  return access;
}

/** A published course by slug with its published lessons in order, or null. */
export async function courseWithLessons(slug: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("courses")
    .select("id, slug, title, lessons:lessons!lessons_course_id_fkey(id, slug, title, sort_order)")
    .eq("slug", slug)
    .eq("status", "published")
    .eq("lessons.status", "published")
    .order("sort_order", { referencedTable: "lessons" })
    .maybeSingle();
  if (error) throw new Error(`learn: course read failed: ${error.message}`);
  return data;
}

/** The lesson's private parts. Empty for a user without access (RLS), never an error. */
export async function lessonContent(lessonId: string) {
  const supabase = await createSupabaseServerClient();
  const [body, files, lesson] = await Promise.all([
    supabase.from("lesson_bodies").select("body").eq("lesson_id", lessonId).maybeSingle(),
    supabase.from("lesson_files").select("id, file_name, size_bytes").eq("lesson_id", lessonId).order("sort_order"),
    // Through the lesson's pointer: an admin's RLS sees every upload attempt, a student's only the current one.
    supabase.from("lessons").select("current:videos!lessons_current_video_id_fkey(playback_id)").eq("id", lessonId).maybeSingle(),
  ]);
  for (const r of [body, files, lesson]) if (r.error) throw new Error(`learn: lesson read failed: ${r.error.message}`);
  return { body: body.data?.body ?? "", files: files.data ?? [], playbackId: lesson.data?.current?.playback_id ?? null };
}
