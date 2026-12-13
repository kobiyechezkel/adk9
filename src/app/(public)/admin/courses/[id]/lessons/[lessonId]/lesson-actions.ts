"use server";

import { refresh } from "next/cache";
import { contentChanged, dbFieldErrors, logError, readTitleSlug, SAVE_FAILED } from "@/lib/admin-content";
import { isAdmin, NOT_ALLOWED, type AdminFormState, type Fail } from "@/lib/auth/admin-action";
import { readField } from "@/lib/auth/validate";
import { canTransition, STATUS_ACTIONS, type ContentStatus } from "@/lib/content";
import { checkUpload, LESSON_FILE_RULE, MAX_LESSON_FILES } from "@/lib/lesson-file-upload";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Ok = { ok: true };

const BUCKET = "lesson-files";
const NOT_FOUND: Fail = { ok: false, message: "השיעור לא נמצא" };
const FILE_NOT_FOUND: Fail = { ok: false, message: "הקובץ לא נמצא" };
const TOO_MANY: Fail = { ok: false, message: `אפשר לצרף עד ${MAX_LESSON_FILES} קבצים לשיעור. צריך להסיר קובץ קודם.` };
const UPLOAD_FAILED: Fail = { ok: false, message: "לא ניתן להעלות את הקובץ כעת. נסו שוב בעוד רגע." };
// The text is written first, so a title or address that fails afterwards leaves the text saved: say exactly that.
const TEXT_ONLY_SAVED = "טקסט השיעור נשמר, אבל הכותרת והכתובת לא. אפשר לתקן ולשמור שוב.";
const SAVED_ELSEWHERE =
  "טקסט השיעור השתנה מאז שהדף נטען (בטאב או מכשיר אחר, או בשמירה קודמת שנקטעה), ולכן השינויים כאן לא נשמרו. כדאי להעתיק את הטקסט, לרענן את הדף ולהדביק אותו מחדש.";

/**
 * The lesson editor form: the text on the private `lesson_bodies` row, then title and slug on `lessons`.
 * The text is written first, only if it is still the version the form was opened with (`bodyVersion`,
 * its updated_at; empty when there is no text row yet). A save from an older tab or the other device
 * therefore stops before writing anything, instead of overwriting newer text or pairing one save's title
 * with another's text. lessons.updated_at can't be the version: a video finishing processing changes it.
 */
export async function updateLesson(id: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(id)) return NOT_FOUND;
  const { title, slug, fieldErrors } = readTitleSlug(formData);
  // Kept as typed (no trim): line breaks and blank lines are the text's paragraphs.
  const body = readField(formData, "body");
  const version = readField(formData, "bodyVersion");
  // bodyVersion travels back in `values`: the form keeps submitting the version its text came from,
  // and only this editor's own successful text write moves it forward.
  const values = { title, slug, body, bodyVersion: version };
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors, values };

  const supabase = await createSupabaseServerClient();
  const bodyWrite = version
    ? await supabase.from("lesson_bodies").update({ body }).eq("lesson_id", id).eq("updated_at", version).select("updated_at")
    : await supabase.from("lesson_bodies").insert({ lesson_id: id, body }).select("updated_at");
  // 23505: another save created the text row first.
  if (bodyWrite.error?.code === "23505" || (!bodyWrite.error && !bodyWrite.data?.length)) return { ok: false, message: SAVED_ELSEWHERE, values };
  if (bodyWrite.error) {
    logError("updateLesson.body", id, bodyWrite.error);
    return { ok: false, message: SAVE_FAILED, values };
  }
  values.bodyVersion = bodyWrite.data[0].updated_at;

  const { data, error } = await supabase.from("lessons").update({ title, slug }).eq("id", id).select("id");
  // From here the text is saved: expire the cache and re-render either way.
  contentChanged();
  if (error) {
    const mapped = dbFieldErrors(error);
    if (!mapped) logError("updateLesson", id, error);
    return mapped
      ? { ok: false, fieldErrors: mapped, message: TEXT_ONLY_SAVED, values }
      : { ok: false, message: TEXT_ONLY_SAVED, values };
  }
  if (!data.length) return { ...NOT_FOUND, values };
  return { ok: true, message: "השינויים נשמרו.", values };
}

/** Publish, unpublish, archive or restore, following the design §4 table. */
export async function setLessonStatus(id: string, to: ContentStatus): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(id) || !Object.hasOwn(STATUS_ACTIONS, to)) return NOT_FOUND;
  const supabase = await createSupabaseServerClient();
  const { data: lesson } = await supabase.from("lessons").select("status").eq("id", id).maybeSingle();
  if (!lesson) return NOT_FOUND;
  if (!canTransition(lesson.status, to)) return { ok: false, message: "אי אפשר לעבור למצב הזה מהמצב הנוכחי" };
  // The status read above is part of the write, so a change made meanwhile (another tab) can't be overwritten.
  const { data: changed, error } = await supabase.from("lessons").update({ status: to }).eq("id", id).eq("status", lesson.status).select("id");
  if (error) {
    logError("setLessonStatus", id, error);
    return { ok: false, message: SAVE_FAILED };
  }
  if (!changed?.length) return { ok: false, message: "המצב השתנה בינתיים. רעננו את הדף ונסו שוב." };
  contentChanged();
  return { ok: true };
}

async function fileCount(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, lessonId: string) {
  const { count, error } = await supabase.from("lesson_files").select("id", { count: "exact", head: true }).eq("lesson_id", lessonId);
  return error ? null : (count ?? 0);
}

/**
 * Step 1 of a file upload (design §5): checks the file and the two-file cap, picks the path and signs it.
 * The browser then sends the bytes straight to Storage with `token`, re-wrapped as `contentType`.
 */
export async function prepareLessonFile(
  lessonId: string,
  file: { name: string; size: number },
): Promise<{ ok: true; path: string; token: string; contentType: string } | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(lessonId)) return NOT_FOUND;
  const check = checkUpload(LESSON_FILE_RULE, file);
  if (!check.ok) return check;

  const supabase = await createSupabaseServerClient();
  const count = await fileCount(supabase, lessonId);
  if (count === null) return UPLOAD_FAILED;
  if (count >= MAX_LESSON_FILES) return TOO_MANY;

  const path = `lessons/${lessonId}/${crypto.randomUUID()}.${check.extension}`;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    logError("prepareLessonFile", lessonId, error);
    return UPLOAD_FAILED;
  }
  return { ok: true, path, token: data.token, contentType: check.contentType };
}

/** Step 3: after the upload, records the file. Size and type come from Storage, not from the browser. */
export async function recordLessonFile(lessonId: string, path: string, fileName: string): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(lessonId)) return NOT_FOUND;
  // Only a path prepareLessonFile could have made for this lesson.
  const shape = new RegExp(`^lessons/${lessonId}/[0-9a-f-]{36}\\.(${Object.keys(LESSON_FILE_RULE.types).join("|")})$`, "i");
  if (!shape.test(path)) return FILE_NOT_FOUND;
  const name = fileName.trim().slice(0, 200) || path.split("/").pop()!;

  const supabase = await createSupabaseServerClient();
  // Already recorded (a repeated call): done. Checked before the cap, whose cleanup would delete a live file.
  const { data: existing } = await supabase.from("lesson_files").select("id").eq("storage_path", path).maybeSingle();
  if (existing) return { ok: true };
  const count = await fileCount(supabase, lessonId);
  if (count === null) return UPLOAD_FAILED;
  // shortcut: the object stays unrecorded (admin-only, uses quota) rather than risk deleting one a concurrent
  // replay of this same path just recorded; orphan cleanup is a Future Improvement in the design.
  if (count >= MAX_LESSON_FILES) return TOO_MANY;

  const { data: info, error: infoError } = await supabase.storage.from(BUCKET).info(path);
  if (infoError || !info?.size || !info.contentType) {
    logError("recordLessonFile.info", lessonId, infoError ?? "no object");
    return UPLOAD_FAILED;
  }
  const { data: row, error } = await supabase
    .from("lesson_files")
    .insert({
      lesson_id: lessonId,
      storage_path: path,
      file_name: name,
      mime_type: info.contentType,
      size_bytes: info.size,
      sort_order: count + 1,
    })
    .select("id")
    .single();
  if (error || !row) {
    // shortcut: the uploaded object stays unrecorded (admin-only, uses quota); orphan cleanup is a Future Improvement in the design.
    logError("recordLessonFile", lessonId, error);
    return UPLOAD_FAILED;
  }

  // Two uploads finishing together both passed the count above. Without a database lock, the rows decide:
  // the first two in (created_at, id) order stay, and a later one backs itself out, row and object.
  const { data: kept } = await supabase
    .from("lesson_files")
    .select("id")
    .eq("lesson_id", lessonId)
    .order("created_at")
    .order("id")
    .limit(MAX_LESSON_FILES);
  if (kept && !kept.some((r) => r.id === row.id)) {
    // Row first: if it can't be removed, keep its object so the row never points at nothing.
    const { error: backOutError } = await supabase.from("lesson_files").delete().eq("id", row.id);
    if (backOutError) {
      logError("recordLessonFile.backOut", lessonId, backOutError);
      refresh();
      return UPLOAD_FAILED;
    }
    await supabase.storage.from(BUCKET).remove([path]);
    refresh();
    return TOO_MANY;
  }
  refresh();
  return { ok: true };
}

/**
 * Removes the row, then the stored object. Lesson files are material, not purchase history.
 * Row first, so a failure in between never leaves a listed file whose bytes are gone (a broken download for
 * students); at worst it leaves an unlisted object, admin-only, for the orphan cleanup in the design.
 */
export async function removeLessonFile(fileId: string): Promise<Ok | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(fileId)) return FILE_NOT_FOUND;
  const supabase = await createSupabaseServerClient();
  const { data: file } = await supabase.from("lesson_files").select("storage_path").eq("id", fileId).maybeSingle();
  if (!file) return FILE_NOT_FOUND;

  const { error } = await supabase.from("lesson_files").delete().eq("id", fileId);
  if (error) {
    logError("removeLessonFile", fileId, error);
    return { ok: false, message: "לא ניתן להסיר את הקובץ כעת" };
  }
  // The file is already off the lesson; a failure here only leaves an unlisted object behind.
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([file.storage_path]);
  if (storageError) logError("removeLessonFile.storage", fileId, storageError);
  refresh();
  return { ok: true };
}

/** A 60-second link so Kobi can open his own file. Downloads under the name he uploaded. */
export async function lessonFileUrl(fileId: string): Promise<{ ok: true; url: string } | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(fileId)) return FILE_NOT_FOUND;
  const supabase = await createSupabaseServerClient();
  const { data: file } = await supabase.from("lesson_files").select("storage_path, file_name").eq("id", fileId).maybeSingle();
  if (!file) return FILE_NOT_FOUND;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(file.storage_path, 60, { download: file.file_name });
  if (error || !data) {
    logError("lessonFileUrl", fileId, error);
    return { ok: false, message: "לא ניתן לפתוח את הקובץ כעת" };
  }
  return { ok: true, url: data.signedUrl };
}
