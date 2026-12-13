"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { contentChanged, dbFieldErrors, logError, neighbour, readTitleSlug, SAVE_FAILED } from "@/lib/admin-content";
import { isAdmin, NOT_ALLOWED, type AdminFormState, type Fail } from "@/lib/auth/admin-action";
import { readField } from "@/lib/auth/validate";
import { canTransition, parseShekelsToAgorot, STATUS_ACTIONS, type ContentStatus } from "@/lib/content";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Ok = { ok: true };
type Direction = "up" | "down";

const NOT_FOUND: Fail = { ok: false, message: "הקורס לא נמצא" };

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

/** Publish, unpublish, archive or restore, following the design §4 table. */
export async function setCourseStatus(id: string, to: ContentStatus): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(id) || !Object.hasOwn(STATUS_ACTIONS, to)) return NOT_FOUND;
  const supabase = await createSupabaseServerClient();
  const { data: course } = await supabase.from("courses").select("status").eq("id", id).maybeSingle();
  if (!course) return NOT_FOUND;
  if (!canTransition(course.status, to)) return { ok: false, message: "אי אפשר לעבור למצב הזה מהמצב הנוכחי" };

  const { error } = await supabase.from("courses").update({ status: to }).eq("id", id);
  if (error) {
    if (dbFieldErrors(error)?.price) return { ok: false, message: "צריך לקבוע מחיר ולשמור לפני הפרסום" };
    logError("setCourseStatus", id, error);
    return { ok: false, message: SAVE_FAILED };
  }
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
 * A rare partial swap (second update fails) only affects order, and the next move fixes it (design §5).
 */
async function swap(
  table: "courses" | "lessons",
  rows: { id: string; sort_order: number }[],
  id: string,
  direction: Direction,
): Promise<Ok | Fail> {
  const self = rows.find((r) => r.id === id);
  const other = neighbour(rows, id, direction);
  if (!self || !other) return { ok: true };
  // Equal sort_orders would swap to the same order; step past the neighbour instead.
  const [a, b] = self.sort_order === other.sort_order ? [other.sort_order + (direction === "up" ? -1 : 1), self.sort_order] : [other.sort_order, self.sort_order];
  const supabase = await createSupabaseServerClient();
  for (const [rowId, sort_order] of [[self.id, a], [other.id, b]] as const) {
    const { error } = await supabase.from(table).update({ sort_order }).eq("id", rowId);
    if (error) {
      logError(`move:${table}`, rowId, error);
      return { ok: false, message: SAVE_FAILED };
    }
  }
  contentChanged();
  return { ok: true };
}
