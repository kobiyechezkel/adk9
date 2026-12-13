import "server-only";
import { refresh, updateTag } from "next/cache";
import { isValidSlug } from "@/lib/content";
import { readField } from "@/lib/auth/validate";

/** Helpers shared by the course, lesson and (Sprint 4 d) article admin actions. */

export const SAVE_FAILED = "לא ניתן לשמור כעת. נסו שוב בעוד רגע.";

/** A public row may have changed: expire the catalog cache tag and re-render the admin page that called the action. */
export function contentChanged() {
  updateTag("content");
  refresh();
}

/** Title and slug, trimmed, with Hebrew field errors. Used by every "new" and "edit" form. */
export function readTitleSlug(formData: FormData) {
  const title = readField(formData, "title").trim();
  const slug = readField(formData, "slug").trim().toLowerCase();
  const fieldErrors: Record<string, string> = {};
  if (!title) fieldErrors.title = "צריך כותרת.";
  else if (title.length > 120) fieldErrors.title = "הכותרת ארוכה מ־120 תווים.";
  if (!isValidSlug(slug)) fieldErrors.slug = "רק אותיות באנגלית, ספרות ומקפים, למשל puppy-training.";
  return { title, slug, fieldErrors };
}

/**
 * Maps a database error to a field error. Postgres names the constraint in the message:
 * <table>_slug_key / lessons_course_id_slug_key (unique), <table>_slug_format, courses_published_needs_price.
 */
export function dbFieldErrors(error: { message: string }): Record<string, string> | null {
  const m = error.message;
  if (/slug_key/.test(m)) return { slug: "הכתובת הזו כבר בשימוש. צריך לבחור אחרת." };
  if (/slug_format/.test(m)) return { slug: "רק אותיות באנגלית, ספרות ומקפים, למשל puppy-training." };
  if (/courses_published_needs_price/.test(m)) return { price: "קורס מפורסם צריך מחיר." };
  return null;
}

export function logError(at: string, id: string, error: unknown) {
  console.error(JSON.stringify({ at, id, error: error instanceof Error ? error.message : (error as { message?: string })?.message ?? String(error) }));
}

/**
 * The neighbour to swap with when moving a row up or down a list in display order (sort_order, created_at),
 * or null at the edge. Archived rows are left out of the list by the caller.
 */
export function neighbour<T extends { id: string }>(rows: T[], id: string, direction: "up" | "down"): T | null {
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return null;
  return rows[direction === "up" ? i - 1 : i + 1] ?? null;
}
