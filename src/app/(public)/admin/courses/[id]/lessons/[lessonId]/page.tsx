import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { requireAdmin } from "@/lib/auth/session";
import { PREVIEW_TOKEN_TTL_SECONDS, signedPlaybackUrl, UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ArrowLink } from "@/components/ui/arrow-link";
import { FilesPanel } from "./files-panel";
import { LessonEditor } from "./lesson-form";
import { syncPendingVideos } from "./sync-video-status";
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
      "id, title, slug, status, course_id, course:courses!lessons_course_id_fkey(status, slug), body:lesson_bodies(body, updated_at), files:lesson_files(id, file_name, mime_type, size_bytes, sort_order), current:videos!lessons_current_video_id_fkey(id, status, playback_id), attempts:videos!videos_lesson_id_fkey(id, status, error, upload_id, created_at)",
    )
    .eq("id", lessonId)
    // Same tie order as apply_video_status.
    .order("created_at", { referencedTable: "attempts", ascending: false })
    .order("id", { referencedTable: "attempts", ascending: false })
    .order("sort_order", { referencedTable: "files" })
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

  // Every stale pending attempt, not only the latest: an older one hidden behind a newer failed upload
  // would otherwise never be recorded as ready, and without a webhook it could never go live.
  const supabase = await createSupabaseServerClient();
  const { data: stale, error } = await supabase
    .from("videos")
    .select("id, upload_id")
    .eq("lesson_id", lessonId)
    .eq("status", "pending")
    .lt("created_at", new Date(Date.now() - REFRESH_AFTER_MS).toISOString())
    // Newest few only: abandoned uploads stay pending for 24 h and must not multiply the Mux calls per load.
    .order("created_at", { ascending: false })
    .limit(3);
  if (error) {
    console.error(JSON.stringify({ at: "lessonPage.stale", lessonId, error: error.message }));
    notice = "לא ניתן לבדוק סטטוס כעת";
  }
  const sync = await syncPendingVideos(stale ?? [], AbortSignal.timeout(3000));
  // Only the attempt the panel shows gets the notice: an older one Mux can't answer for (say, after a key
  // change) would otherwise show it on every load with no way to clear it. Its failure is still logged.
  if (lesson.attempts[0] && sync.failedIds.includes(lesson.attempts[0].id)) notice = "לא ניתן לבדוק סטטוס כעת";
  if (sync.changed) lesson = (await loadLesson(lessonId)) ?? lesson;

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
    <AreaPage title={lesson.title} lead={<ArrowLink href={`/admin/courses/${id}`}>חזרה לקורס</ArrowLink>}>
      <LessonEditor
        lesson={{ id: lesson.id, title: lesson.title, slug: lesson.slug, body: lesson.body?.body ?? "", bodyVersion: lesson.body?.updated_at ?? "", status: lesson.status }}
        videoProcessing={latest?.status === "pending"}
        hasVideo={current !== null}
        courseLive={lesson.course.status === "published"}
        courseSlug={lesson.course.slug}
      />
      <FilesPanel lessonId={lesson.id} files={lesson.files} />
      {/* Visual label only: the unchanged VideoPanel names itself with its own sr-only h2. */}
      <p aria-hidden="true" className="mt-14 mb-4 font-display text-[2.75rem] leading-[0.92]">סרטון</p>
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
