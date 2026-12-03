"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { applyVideoStatus } from "@/lib/apply-video-status";
import { getCurrentUser } from "@/lib/auth/session";
import { createUpload, type VideoStatus } from "@/lib/mux";
import { siteUrl } from "@/lib/site-url";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkVideoFile } from "@/lib/video-upload";
import { syncVideoStatus } from "./sync-video-status";

type Fail = { ok: false; message: string };

const NOT_ALLOWED: Fail = { ok: false, message: "אין הרשאה" };
const CANT_START = "לא ניתן להתחיל העלאה כעת";
const CANT_CHECK = "לא ניתן לבדוק סטטוס כעת";

async function isAdmin(): Promise<boolean> {
  return (await getCurrentUser())?.role === "admin";
}

/** The browser's origin, if it is this site or listed in MUX_UPLOAD_ORIGINS. Mux only accepts the upload from it. */
async function allowedOrigin(): Promise<string | null> {
  const origin = (await headers()).get("origin");
  if (!origin) return null;
  const listed = (process.env.MUX_UPLOAD_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
  if (listed.includes(origin)) return origin;
  try {
    return new URL(origin).origin === new URL(await siteUrl()).origin ? origin : null;
  } catch {
    return null;
  }
}

/** Starts a Mux direct upload for a lesson and records the pending video row. The browser then sends the file to `uploadUrl`. */
export async function createVideoUpload(
  lessonId: string,
  file: { name: string; size: number; type: string },
): Promise<{ ok: true; videoId: string; uploadUrl: string } | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  const check = checkVideoFile(file);
  if (!check.ok) return check;

  const origin = await allowedOrigin();
  if (!origin) return { ok: false, message: CANT_START };

  const videoId = crypto.randomUUID();
  let upload: { uploadId: string; url: string };
  try {
    upload = await createUpload(videoId, origin);
  } catch (e) {
    console.error(JSON.stringify({ at: "createVideoUpload", lessonId, error: String(e) }));
    return { ok: false, message: CANT_START };
  }

  // Server client: the admin policy and column grants apply. An orphaned Mux upload expires after 24 h.
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("videos").insert({ id: videoId, lesson_id: lessonId, upload_id: upload.uploadId });
  if (error) {
    console.error(JSON.stringify({ at: "createVideoUpload", lessonId, error: error.message }));
    return { ok: false, message: CANT_START };
  }
  return { ok: true, videoId, uploadUrl: upload.url };
}

/** Asks Mux for a pending video's status now, records it, and re-renders the lesson page. */
export async function refreshVideoStatus(videoId: string): Promise<{ ok: true; status: VideoStatus } | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;

  const supabase = await createSupabaseServerClient();
  const { data: video } = await supabase
    .from("videos")
    .select("id, status, upload_id, lesson:lessons!videos_lesson_id_fkey(id, course_id)")
    .eq("id", videoId)
    .maybeSingle();
  if (!video) return { ok: false, message: "הסרטון לא נמצא" };
  const path = `/admin/courses/${video.lesson.course_id}/lessons/${video.lesson.id}`;
  // Already final (a webhook got there first): re-render so the panel shows it.
  if (video.status !== "pending") {
    revalidatePath(path);
    return { ok: true, status: video.status };
  }

  let status: VideoStatus;
  try {
    status = await syncVideoStatus(video, AbortSignal.timeout(5000));
  } catch (e) {
    console.error(JSON.stringify({ at: "refreshVideoStatus", videoId, error: String(e) }));
    return { ok: false, message: CANT_CHECK };
  }
  revalidatePath(path);
  return { ok: true, status };
}

/**
 * Marks an attempt failed after the browser upload broke off (UpChunk gave up), so the panel offers
 * "upload again" instead of waiting on an upload that will never arrive. A no-op once the row is final.
 * Admin-checked server code calling apply_video_status through the admin client (design exception).
 */
export async function markUploadFailed(videoId: string): Promise<{ ok: true } | Fail> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  try {
    await applyVideoStatus(videoId, { status: "failed", error: "ההעלאה נקטעה לפני שהסתיימה" });
  } catch (e) {
    console.error(JSON.stringify({ at: "markUploadFailed", videoId, error: String(e) }));
    return { ok: false, message: CANT_CHECK };
  }
  return { ok: true };
}
