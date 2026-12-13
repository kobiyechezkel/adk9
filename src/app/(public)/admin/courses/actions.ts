"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { contentChanged, dbFieldErrors, logError, readTitleSlug, SAVE_FAILED } from "@/lib/admin-content";
import { isAdmin, NOT_ALLOWED, type AdminFormState, type Fail } from "@/lib/auth/admin-action";
import { readField } from "@/lib/auth/validate";
import { AUDIENCE_MAX, canTransition, charLength, parseShekelsToAgorot, STATUS_ACTIONS, type ContentStatus } from "@/lib/content";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Ok = { ok: true };
type Direction = "up" | "down";

const NOT_FOUND: Fail = { ok: false, message: "הקורס לא נמצא" };
const STALE: Fail = { ok: false, message: "המצב השתנה בינתיים. רעננו את הדף ונסו שוב." };

/** "New course": title and slug. Creates a draft at the end of the list and opens its editor. */
export async function createCourse(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  const { title, slug, fieldErrors } = readTitleSlug(formData);
  const values = { title, slug };
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  const { data: last } = await supabase.from("courses").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("courses")
    .insert({ title, slug, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) {
    const mapped = dbFieldErrors(error);
    if (!mapped) logError("createCourse", slug, error);
    return mapped ? { ok: false, fieldErrors: mapped, values } : { ok: false, message: SAVE_FAILED, values };
  }
  updateTag("content"); // a draft changes no public page, but every content write expires the tag (design §7)
  redirect(`/admin/courses/${data.id}`);
}

/** The course editor form. Price is typed in shekels and stored in agorot; empty means "not set yet". */
export async function updateCourse(id: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(id)) return NOT_FOUND;
  const { title, slug, fieldErrors } = readTitleSlug(formData);
  const description = readField(formData, "description").trim();
  const audience = readField(formData, "audience").trim();
  const price = readField(formData, "price").trim();
  const values = { title, slug, description, audience, price };
  const priceAgorot = price ? parseShekelsToAgorot(price) : null;
  if (price && priceAgorot === null) fieldErrors.price = "מחיר בשקלים, למשל 149 או 149.90.";
  if (charLength(audience) > AUDIENCE_MAX) fieldErrors.audience = `עד ${AUDIENCE_MAX} תווים (עכשיו ${charLength(audience)}).`;
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("courses")
    .update({ title, slug, description, audience, price_agorot: priceAgorot })
    .eq("id", id)
    .select("id");
  if (error) {
    const mapped = dbFieldErrors(error);
    if (!mapped) logError("updateCourse", id, error);
    return mapped ? { ok: false, fieldErrors: mapped, values } : { ok: false, message: SAVE_FAILED, values };
  }
  if (!data.length) return { ...NOT_FOUND, values };
  contentChanged();
  return { ok: true, message: "השינויים נשמרו.", values };
}

const NEEDS_AUDIENCE = "צריך לכתוב למי הקורס מתאים ולשמור לפני הפרסום";

/** Publish, unpublish, archive or restore, following the design §4 table. */
export async function setCourseStatus(id: string, to: ContentStatus): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(id) || !Object.hasOwn(STATUS_ACTIONS, to)) return NOT_FOUND;
  const supabase = await createSupabaseServerClient();
  const { data: course } = await supabase.from("courses").select("status, audience").eq("id", id).maybeSingle();
  if (!course) return NOT_FOUND;
  if (!canTransition(course.status, to)) return { ok: false, message: "אי אפשר לעבור למצב הזה מהמצב הנוכחי" };
  // The audience line is the hook on the public notice, so like the price it is required to publish (decisions.md #29).
  if (to === "published" && !course.audience.trim()) return { ok: false, message: NEEDS_AUDIENCE };

  // The status read above is part of the write, so a change made meanwhile (another tab) can't be overwritten.
  const { data: changed, error } = await supabase.from("courses").update({ status: to }).eq("id", id).eq("status", course.status).select("id");
  if (error) {
    const mapped = dbFieldErrors(error);
    if (mapped?.price) return { ok: false, message: "צריך לקבוע מחיר ולשמור לפני הפרסום" };
    if (mapped?.audience) return { ok: false, message: NEEDS_AUDIENCE };
    logError("setCourseStatus", id, error);
    return { ok: false, message: SAVE_FAILED };
  }
  if (!changed?.length) return STALE;
  contentChanged();
  return { ok: true };
}

export async function moveCourse(id: string, direction: Direction): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  const supabase = await createSupabaseServerClient();
  const { data: rows, error } = await supabase
    .from("courses")
    .select("id, sort_order")
    .neq("status", "archived")
    .order("sort_order")
    .order("created_at");
  if (error) {
    logError("moveCourse", id, error);
    return { ok: false, message: SAVE_FAILED };
  }
  return swap("courses", rows, id, direction);
}

/**
 * "New lesson" on the course editor: title only. The address is automatic, lesson-<n> by position (Orel,
 * 2026-12-13): lesson pages are for signed-in students only, so a readable slug buys nothing and Kobi
 * would have to invent an English one. It stays editable in the lesson editor. Then the editor opens.
 */
export async function createLesson(courseId: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(courseId)) return NOT_FOUND;
  const { title, fieldErrors } = readTitleSlug(formData);
  const values = { title };
  if (fieldErrors.title) return { ok: false, fieldErrors: { title: fieldErrors.title }, values };

  const supabase = await createSupabaseServerClient();
  const { data: last } = await supabase
    .from("lessons")
    .select("sort_order")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const sort_order = (last?.sort_order ?? 0) + 1;
  // If Kobi already renamed another lesson to lesson-<n>, the second try adds a short random suffix.
  let result = await supabase.from("lessons").insert({ course_id: courseId, title, slug: `lesson-${sort_order}`, sort_order }).select("id").single();
  if (result.error && /slug_key/.test(result.error.message)) {
    const slug = `lesson-${sort_order}-${crypto.randomUUID().slice(0, 4)}`;
    result = await supabase.from("lessons").insert({ course_id: courseId, title, slug, sort_order }).select("id").single();
  }
  const { data, error } = result;
  if (error) {
    logError("createLesson", courseId, error);
    return { ok: false, message: SAVE_FAILED, values };
  }
  updateTag("content");
  redirect(`/admin/courses/${courseId}/lessons/${data.id}`);
}

export async function moveLesson(id: string, direction: Direction): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  const supabase = await createSupabaseServerClient();
  const { data: lesson } = await supabase.from("lessons").select("course_id").eq("id", id).maybeSingle();
  if (!lesson) return { ok: false, message: "השיעור לא נמצא" };
  const { data: rows, error } = await supabase
    .from("lessons")
    .select("id, sort_order")
    .eq("course_id", lesson.course_id)
    .neq("status", "archived")
    .order("sort_order")
    .order("created_at");
  if (error) {
    logError("moveLesson", id, error);
    return { ok: false, message: SAVE_FAILED };
  }
  return swap("lessons", rows, id, direction);
}

/**
 * Swaps sort_order with the neighbour in display order, by two updates. A move at the edge is a no-op.
 * Tied sort_orders (two creates at the same moment) are first renumbered 1..n in display order, so the
 * swap keeps every other row in place. A rare partial write only affects order, and the next move fixes
 * it (design §5); the list is re-read either way.
 */
async function swap(
  table: "courses" | "lessons",
  rows: { id: string; sort_order: number }[],
  id: string,
  direction: Direction,
): Promise<Ok | Fail> {
  const i = rows.findIndex((r) => r.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || !rows[j]) return { ok: true };
  const tied = new Set(rows.map((r) => r.sort_order)).size < rows.length;
  const order = rows.map((r, k) => ({ id: r.id, from: r.sort_order, to: tied ? k + 1 : r.sort_order }));
  [order[i].to, order[j].to] = [order[j].to, order[i].to];

  const supabase = await createSupabaseServerClient();
  let wrote = false;
  for (const row of order.filter((r) => r.to !== r.from)) {
    const { error } = await supabase.from(table).update({ sort_order: row.to }).eq("id", row.id);
    if (error) {
      logError(`move:${table}`, row.id, error);
      if (wrote) contentChanged();
      return { ok: false, message: SAVE_FAILED };
    }
    wrote = true;
  }
  contentChanged();
  return { ok: true };
}
