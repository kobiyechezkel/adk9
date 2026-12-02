import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { requireAdmin } from "@/lib/auth/session";
import { PREVIEW_TOKEN_TTL_SECONDS, signedPlaybackUrl, UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { syncVideoStatus } from "./sync-video-status";
import { VideoPanel } from "./video-panel";

export const metadata: Metadata = { title: "שיעור | ניהול", robots: { index: false } };

/** Only pending attempts older than this are checked with Mux on page load; a fresh one is still uploading. */
const REFRESH_AFTER_MS = 30_000;

type Params = Promise<{ id: string; lessonId: string }>;

export default function Page({ params }: { params: Params }) {
  // params and the session are request data, so everything below waits behind Suspense (Cache Components).
  return (
    <Suspense fallback={<AreaPage title="שיעור"><AreaPending /></AreaPage>}>
      <LessonVideo params={params} />
    </Suspense>
  );
}

async function loadLesson(lessonId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("lessons")
    .select(
      "id, title, course_id, current:videos!lessons_current_video_id_fkey(id, status, playback_id), attempts:videos!videos_lesson_id_fkey(id, status, error, upload_id, created_at)",
    )
    .eq("id", lessonId)
    .order("created_at", { referencedTable: "attempts", ascending: false })
    .limit(1, { referencedTable: "attempts" })
    .maybeSingle();
  return data;
}

/**
 * The lesson with its current video and latest attempt, after the page-load refresh, plus the signed preview URL.
 * A plain function, not a component: it reads the clock, which runs only at request time (after requireAdmin).
 */
async function loadPanelData(lessonId: string) {
  let lesson = await loadLesson(lessonId);
  if (!lesson) return null;
  let notice: string | null = null;

  const pending = lesson.attempts[0];
  if (pending?.status === "pending" && Date.now() - Date.parse(pending.created_at) > REFRESH_AFTER_MS) {
    try {
      const status = await syncVideoStatus(pending, AbortSignal.timeout(3000));
      if (status !== "pending") lesson = (await loadLesson(lessonId)) ?? lesson;
    } catch (e) {
      console.error(JSON.stringify({ at: "lessonPage.refresh", videoId: pending.id, error: String(e) }));
      notice = "לא ניתן לבדוק סטטוס כעת";
    }
  }

  let playbackUrl: string | null = null;
  const current = lesson.current;
  if (current?.status === "ready" && current.playback_id) {
    try {
      playbackUrl = await signedPlaybackUrl(current.playback_id, PREVIEW_TOKEN_TTL_SECONDS);
    } catch (e) {
      console.error(JSON.stringify({ at: "lessonPage.sign", videoId: current.id, error: String(e) }));
      notice = "לא ניתן להציג את הסרטון כעת";
    }
  }

  return { lesson, current, playbackUrl, notice };
}

async function LessonVideo({ params }: { params: Params }) {
  const { id, lessonId } = await params;
  if (!UUID.test(id) || !UUID.test(lessonId)) notFound();
  await requireAdmin(`/admin/courses/${id}/lessons/${lessonId}`);

  const data = await loadPanelData(lessonId);
  if (!data || data.lesson.course_id !== id) notFound();
  const { lesson, current, playbackUrl, notice } = data;
  const latest = lesson.attempts[0];
  return (
    <AreaPage title={lesson.title}>
      {/* Mux ids stay on the server: only the signed URL and plain status fields reach the client. */}
      <VideoPanel
        lessonId={lesson.id}
        lessonTitle={lesson.title}
        current={current ? { id: current.id } : null}
        latest={latest ? { id: latest.id, status: latest.status, error: latest.error, createdAt: latest.created_at } : null}
        playbackUrl={playbackUrl}
        notice={notice}
      />
    </AreaPage>
  );
}
