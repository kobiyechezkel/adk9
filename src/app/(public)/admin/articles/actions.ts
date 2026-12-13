"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { contentChanged, dbFieldErrors, logError, readTitleSlug, SAVE_FAILED } from "@/lib/admin-content";
import { isAdmin, NOT_ALLOWED, type AdminFormState, type Fail } from "@/lib/auth/admin-action";
import { readField } from "@/lib/auth/validate";
import { canTransition, STATUS_ACTIONS, SUMMARY_MAX, type ContentStatus } from "@/lib/content";
import { checkUpload, COVER_RULE } from "@/lib/lesson-file-upload";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Ok = { ok: true };

const BUCKET = "article-images";
const NOT_FOUND: Fail = { ok: false, message: "המאמר לא נמצא" };
const STALE = "המאמר השתנה בינתיים (בטאב או במכשיר אחר). רעננו את הדף ונסו שוב.";
const NEEDS_BODY = "צריך לכתוב את המאמר ולשמור לפני הפרסום";
const EMPTY_PUBLISHED = "מאמר מפורסם לא יכול להיות ריק. כדי להוריד אותו מהאתר, החזירו אותו לטיוטה.";
/**
 * "Has a character JS trim() would keep": the same class as courses_published_needs_audience (decisions.md #29).
 * Written with \s and \uXXXX escapes so one string works as a JS RegExp and as a Postgres regex (PostgREST `match`),
 * which lets the publish write itself require a non-blank body.
 */
const NONBLANK = String.raw`[^\s   -     　﻿]`;
const hasText = (s: string) => new RegExp(NONBLANK).test(s);

/** "New article": title and slug. Creates a draft and opens its editor. */
export async function createArticle(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  const { title, slug, fieldErrors } = readTitleSlug(formData);
  const values = { title, slug };
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("articles").insert({ title, slug }).select("id").single();
  if (error) {
    const mapped = dbFieldErrors(error);
    if (!mapped) logError("createArticle", slug, error);
    return mapped ? { ok: false, fieldErrors: mapped, values } : { ok: false, message: SAVE_FAILED, values };
  }
  updateTag("content");
  redirect(`/admin/articles/${data.id}`);
}

/**
 * The article editor form, one row. The cover arrives as the path prepareCoverUpload signed (a hidden field;
 * "" removes the cover). A new path must be one this article's upload could have made and must exist in Storage.
 * The write is conditional on the cover the editor loaded (`cover_loaded`): a tab opened before another save
 * changed the cover gets STALE instead of re-attaching an object that save is about to remove, and the object
 * removed afterwards is exactly the one this write replaced. An empty body is written only where the article is
 * not published, in the same statement, so a publish racing this save can't leave a blank page live.
 */
export async function updateArticle(id: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(id)) return NOT_FOUND;
  const { title, slug, fieldErrors } = readTitleSlug(formData);
  // Form submission sends line breaks as \r\n; count them as one, as the textarea's maxlength and counter do.
  const summary = readField(formData, "summary").replace(/\r\n?/g, "\n").trim();
  // Kept as typed (no trim): blank lines are the paragraphs.
  const body = readField(formData, "body");
  const coverPath = readField(formData, "cover_path");
  const loadedPath = readField(formData, "cover_loaded") || null;
  const coverAlt = readField(formData, "cover_alt").trim();
  const values = { title, slug, summary, body, cover_path: coverPath, cover_alt: coverAlt };
  if (summary.length > SUMMARY_MAX) fieldErrors.summary = `עד ${SUMMARY_MAX} תווים (עכשיו ${summary.length}).`;
  if (coverPath && !coverAlt) fieldErrors.cover_alt = "צריך לתאר מה רואים בתמונה, בשביל מי שלא רואה אותה.";
  if (coverAlt.length > 200) fieldErrors.cover_alt = "עד 200 תווים.";
  const shape = new RegExp(`^articles/${id}/[0-9a-f-]{36}\\.(${Object.keys(COVER_RULE.types).join("|")})$`);
  if (coverPath && !shape.test(coverPath)) return { ok: false, message: "התמונה לא נמצאה. צריך להעלות אותה שוב.", values: { ...values, cover_path: "" } };
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  const newPath = coverPath || null;
  const blank = !hasText(body);

  if (newPath && newPath !== loadedPath) {
    const { data: info, error: infoError } = await supabase.storage.from(BUCKET).info(newPath);
    if (infoError || !info?.size) return { ok: false, message: "התמונה לא נמצאה. צריך להעלות אותה שוב.", values: { ...values, cover_path: loadedPath ?? "" } };
  }

  let update = supabase
    .from("articles")
    .update({ title, slug, summary, body, cover_path: newPath, cover_alt: newPath ? coverAlt : "" })
    .eq("id", id);
  update = loadedPath ? update.eq("cover_path", loadedPath) : update.is("cover_path", null);
  if (blank) update = update.neq("status", "published");
  const { data, error } = await update.select("id");
  if (error) {
    const mapped = dbFieldErrors(error);
    if (!mapped) logError("updateArticle", id, error);
    return mapped ? { ok: false, fieldErrors: mapped, values } : { ok: false, message: SAVE_FAILED, values };
  }
  if (!data.length) {
    // Nothing written: tell an empty published article apart from a change made elsewhere, or a missing row.
    const { data: row } = await supabase.from("articles").select("status, cover_path").eq("id", id).maybeSingle();
    if (!row) return { ...NOT_FOUND, values };
    if (blank && row.status === "published" && row.cover_path === loadedPath) return { ok: false, fieldErrors: { body: EMPTY_PUBLISHED }, values };
    return { ok: false, message: STALE, values };
  }

  if (loadedPath && loadedPath !== newPath) {
    // The row no longer points at it; a failure only leaves an unlisted object (orphan cleanup, design Future Improvements).
    const { error: removeError } = await supabase.storage.from(BUCKET).remove([loadedPath]);
    if (removeError) logError("updateArticle.removeCover", id, removeError);
  }
  contentChanged();
  return { ok: true, message: "השינויים נשמרו.", values };
}

/** Publish, unpublish, archive or restore, following the design §4 table. An empty article is not published. */
export async function setArticleStatus(id: string, to: ContentStatus): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(id) || !Object.hasOwn(STATUS_ACTIONS, to)) return NOT_FOUND;
  const supabase = await createSupabaseServerClient();
  const { data: article } = await supabase.from("articles").select("status, body").eq("id", id).maybeSingle();
  if (!article) return NOT_FOUND;
  if (!canTransition(article.status, to)) return { ok: false, message: "אי אפשר לעבור למצב הזה מהמצב הנוכחי" };
  if (to === "published" && !hasText(article.body)) return { ok: false, message: NEEDS_BODY };
  // The status read above is part of the write, so a change made meanwhile (another tab) can't be overwritten;
  // publishing also requires the body to have text at write time, so a save emptying it meanwhile can't slip through.
  let write = supabase.from("articles").update({ status: to }).eq("id", id).eq("status", article.status);
  if (to === "published") write = write.filter("body", "match", NONBLANK);
  const { data: changed, error } = await write.select("id");
  if (error) {
    logError("setArticleStatus", id, error);
    return { ok: false, message: SAVE_FAILED };
  }
  if (!changed?.length) return { ok: false, message: "המצב השתנה בינתיים. רעננו את הדף ונסו שוב." };
  contentChanged();
  return { ok: true };
}

/**
 * Step 1 of a cover upload (design §5): checks the image, picks the path and signs it. The browser sends the
 * bytes to Storage, then puts the path in the form; saving the form makes it the cover.
 */
export async function prepareCoverUpload(
  articleId: string,
  file: { name: string; size: number },
): Promise<{ ok: true; path: string; token: string; contentType: string } | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(articleId)) return NOT_FOUND;
  const check = checkUpload(COVER_RULE, file);
  if (!check.ok) return check;
  const path = `articles/${articleId}/${crypto.randomUUID()}.${check.extension}`;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    logError("prepareCoverUpload", articleId, error);
    return { ok: false, message: "לא ניתן להעלות את התמונה כעת. נסו שוב בעוד רגע." };
  }
  return { ok: true, path, token: data.token, contentType: check.contentType };
}
