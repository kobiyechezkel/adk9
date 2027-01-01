import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { LessonPlayer } from "@/components/lesson-player";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireUser } from "@/lib/auth/session";
import { isValidSlug, toParagraphs } from "@/lib/content";
import { activeAccess, courseWithLessons, lessonContent, trialPicks } from "@/lib/learn";
import { PREVIEW_TOKEN_TTL_SECONDS, signedPlaybackUrl } from "@/lib/mux";
import { NoAccess } from "../../no-access";

export const metadata: Metadata = { title: "שיעור | הלמידה שלי", robots: { index: false } };

type Params = Promise<{ courseSlug: string; lessonSlug: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<AreaPage title="שיעור"><AreaPending /></AreaPage>}>
      <LearnLesson params={params} />
    </Suspense>
  );
}

async function LearnLesson({ params }: { params: Params }) {
  const { courseSlug, lessonSlug } = await params;
  const user = await requireUser(`/learn/${encodeURIComponent(courseSlug)}/${encodeURIComponent(lessonSlug)}`);
  if (!isValidSlug(courseSlug) || !isValidSlug(lessonSlug)) notFound();
  const course = await courseWithLessons(courseSlug);
  // Looked up inside its own course, so a lesson slug from another course is not found.
  const lesson = course?.lessons.find((l) => l.slug === lessonSlug);
  if (!course || !lesson) notFound();

  const back = <ArrowLink href={`/learn/${course.slug}`}>{course.title}</ArrowLink>;
  // Checked before any private read: without access nothing private is fetched or signed.
  // The no-access page is titled with the course, so its back link goes to /learn rather than repeat the title.
  let open = course.lessons;
  if (!(await activeAccess(user.id)).has(course.id)) {
    const picks = await trialPicks(user.id);
    open = course.lessons.filter((l) => picks.has(l.id));
  }
  if (!open.includes(lesson)) {
    return <NoAccess opened={open} title={course.title} slug={course.slug} price={course.price_agorot} userId={user.id} courseId={course.id} lead={<ArrowLink href="/learn">הלמידה שלי</ArrowLink>} />;
  }

  const { body, files, playbackId } = await lessonContent(lesson.id);
  let playbackUrl: string | null = null;
  let videoError = false;
  if (playbackId) {
    try {
      // Same lifetime as the admin preview; an expired link gets the player's "reload the page" message.
      playbackUrl = await signedPlaybackUrl(playbackId, PREVIEW_TOKEN_TTL_SECONDS);
    } catch (e) {
      console.error(JSON.stringify({ at: "learnLesson.sign", lessonId: lesson.id, error: String(e) }));
      videoError = true;
    }
  }
  // Previous and next among the lessons this student can open.
  const index = open.indexOf(lesson);
  const prev = open[index - 1];
  const next = open[index + 1];

  return (
    <AreaPage title={lesson.title} lead={back}>
      {playbackUrl && <LessonPlayer src={playbackUrl} title={lesson.title} />}
      {videoError && <p role="alert" className="border-2 border-brand p-4 font-bold text-brand">לא ניתן להציג את הסרטון כעת. נסו שוב בעוד כמה דקות.</p>}

      {body.trim() && (
        <div className="mt-8 space-y-4 text-lg leading-relaxed">
          {toParagraphs(body).map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <section aria-labelledby="files-title" className="mt-10">
          <h2 id="files-title" className="text-xl font-bold">
            קבצים להורדה
          </h2>
          <ul className="mt-3 space-y-2">
            {files.map((f) => (
              <li key={f.id}>
                {/* A plain link: the route re-checks access and hands out a one-minute download link. */}
                <a href={`/api/lesson-files/${f.id}`} className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-[0.2em]">
                  {f.file_name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="מעבר בין שיעורים" className="mt-12 flex flex-wrap justify-between gap-4 border-t-2 border-foreground pt-6">
        {prev ? <ArrowLink back href={`/learn/${course.slug}/${prev.slug}`}>{`הקודם: ${prev.title}`}</ArrowLink> : <span />}
        {/* ms-auto: when the two wrap onto separate lines, "next" still sits at the end, where its arrow points. */}
        {next && <div className="ms-auto">
          <ArrowLink href={`/learn/${course.slug}/${next.slug}`}>{`הבא: ${next.title}`}</ArrowLink>
        </div>}
      </nav>
    </AreaPage>
  );
}
