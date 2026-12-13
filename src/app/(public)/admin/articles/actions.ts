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
 * "" removes the cover). A new path must be one this article's upload could have made and must exist in
 * Storage, which also catches a stale tab sending a cover another save already removed. The write is
 * conditional on the cover the row had when read, so the old object removed afterwards is never one a
 * concurrent save just set.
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
  const coverAlt = readField(formData, "cover_alt").trim();
  const values = { title, slug, summary, body, cover_path: coverPath, cover_alt: coverAlt };
  if (summary.length > SUMMARY_MAX) fieldErrors.summary = `עד ${SUMMARY_MAX} תווים (עכשיו ${summary.length}).`;
  if (coverPath && !coverAlt) fieldErrors.cover_alt = "צריך לתאר מה רואים בתמונה, בשביל מי שלא רואה אותה.";
  if (coverAlt.length > 200) fieldErrors.cover_alt = "עד 200 תווים.";
  const shape = new RegExp(`^articles/${id}/[0-9a-f-]{36}\\.(${Object.keys(COVER_RULE.types).join("|")})$`);
  if (coverPath && !shape.test(coverPath)) return { ok: false, message: "התמונה לא נמצאה. צריך להעלות אותה שוב.", values: { ...values, cover_path: "" } };
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  const { data: current } = await supabase.from("articles").select("cover_path, status").eq("id", id).maybeSingle();
  if (!current) return { ...NOT_FOUND, values };
  // Publishing refuses an empty article (setArticleStatus); saving a live one empty would leave a blank page up.
  if (current.status === "published" && !body.trim())
    return { ok: false, fieldErrors: { body: "מאמר מפורסם לא יכול להיות ריק. כדי להוריד אותו מהאתר, החזירו אותו לטיוטה." }, values };
  const oldPath = current.cover_path;
  const newPath = coverPath || null;

  if (newPath && newPath !== oldPath) {
    const { data: info, error: infoError } = await supabase.storage.from(BUCKET).info(newPath);
    if (infoError || !info?.size) return { ok: false, message: "התמונה לא נמצאה. צריך להעלות אותה שוב.", values: { ...values, cover_path: oldPath ?? "" } };
  }

  const update = supabase
    .from("articles")
    .update({ title, slug, summary, body, cover_path: newPath, cover_alt: newPath ? coverAlt : "" })
    .eq("id", id);
  const { data, error } = await (oldPath ? update.eq("cover_path", oldPath) : update.is("cover_path", null)).select("id");
  if (error) {
    const mapped = dbFieldErrors(error);
    if (!mapped) logError("updateArticle", id, error);
    return mapped ? { ok: false, fieldErrors: mapped, values } : { ok: false, message: SAVE_FAILED, values };
  }
  if (!data.length) return { ok: false, message: STALE, values };

  if (oldPath && oldPath !== newPath) {
    // The row no longer points at it; a failure only leaves an unlisted object (orphan cleanup, design Future Improvements).
    const { error: removeError } = await supabase.storage.from(BUCKET).remove([oldPath]);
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
  if (to === "published" && !article.body.trim()) return { ok: false, message: NEEDS_BODY };
  // The status read above is part of the write, so a change made meanwhile (another tab) can't be overwritten.
  const { data: changed, error } = await supabase.from("articles").update({ status: to }).eq("id", id).eq("status", article.status).select("id");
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
