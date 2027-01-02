import { courseFacts, IncludedBox } from "@/components/course-notice";
import { Sheet } from "@/components/notice";
import { ArrowLink } from "@/components/ui/arrow-link";
import Link from "next/link";
import { Container } from "@/components/ui/layout";
import { toParagraphs } from "@/lib/content";

export type CourseViewData = {
  title: string;
  audience: string;
  description: string;
  price_agorot: number | null;
  lessons: { id: string; title: string }[];
};

const display = "font-display leading-[0.92] text-balance";
/** One tear-off tab of the trial/purchase fringe. */
const tab = "flex min-h-[4.5rem] flex-1 items-center justify-center rounded-b-[3px] px-3 py-3 text-center text-[1.0625rem] leading-tight font-bold sm:text-lg";

/**
 * The course page body, shared by Kobi's admin preview and the public /courses/[courseSlug].
 * Takes plain data and fetches nothing, so each caller decides which rows it may show.
 * The course is its own notice pinned on the wall (hook band, title, facts, description, the
 * trial/purchase fringe), beside the "every course includes" half-sheet; the lessons follow on paper.
 * `checkoutHref` (the public page only) makes the trial tab live, and the purchase tab too when the course has a
 * price; the admin preview leaves it out and keeps both tabs printed.
 */
export function CourseView({ course, checkoutHref }: { course: CourseViewData; checkoutHref?: string }) {
  const paragraphs = toParagraphs(course.description);
  const isPublic = Boolean(checkoutHref);
  const buyHref = checkoutHref && course.price_agorot ? checkoutHref : null;
  return (
    <article aria-labelledby="course-title">
      <section className="on-wall">
        <Container className="grid items-start gap-x-10 gap-y-12 pt-8 pb-16 sm:pt-10 lg:grid-cols-12 lg:pt-12 lg:pb-20">
          <Sheet className="lg:col-span-7">
            {course.audience && (
              <div className="border-b-2 border-foreground bg-surface px-4 py-3 sm:px-6 lg:px-8">
                <p className={`${display} text-hook text-brand`}>{course.audience}</p>
              </div>
            )}
            <div className="px-4 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8">
              <h1 id="course-title" className={`${display} text-[clamp(3.25rem,1.8rem+4vw,5rem)]`}>
                {course.title}
              </h1>
              <p className="mt-3 text-xl font-bold tabular-nums">{courseFacts(course.price_agorot, course.lessons.length)}</p>
              {paragraphs.length > 0 && (
                <div className="mt-5 max-w-[62ch] space-y-4 text-lg leading-relaxed">
                  {paragraphs.map((p, i) => (
                    <p key={i} className="whitespace-pre-line">
                      {p}
                    </p>
                  ))}
                </div>
              )}
              {!buyHref && <p className="mt-6 text-muted">{isPublic ? "הרכישה תיפתח כאן בקרוב." : "בתצוגה המקדימה הכפתורים לא פעילים."}</p>}
              {/* A printed tab is not live yet, so it gets no logo red ("press here"); the live purchase tab does. */}
              <div className="perforation mt-6 flex gap-2 pt-3">
                {isPublic ? (
                  <Link href="/free" className={`${tab} border-2 border-brand text-brand transition-colors hover:bg-surface`}>
                    ניסיון בחינם
                  </Link>
                ) : (
                  <span className={`${tab} bg-surface text-muted`}>ניסיון בחינם</span>
                )}
                {buyHref ? (
                  <Link href={buyHref} className={`${tab} bg-brand text-brand-contrast transition-colors hover:bg-brand-hover`}>
                    לרכישה
                  </Link>
                ) : (
                  <span className={`${tab} bg-surface text-muted`}>רכישת הקורס</span>
                )}
              </div>
            </div>
          </Sheet>

          <Sheet tilt={1} className="p-6 sm:p-8 lg:col-span-5 lg:me-6 lg:mt-6">
            <IncludedBox boxed={false} heading="h2" />
          </Sheet>
        </Container>
      </section>

      <section aria-labelledby="lessons-title" className="py-16 sm:py-24">
        <Container>
          <div className="lg:w-7/12">
            <h2 id="lessons-title" className={`${display} text-[clamp(2.75rem,1.9rem+3vw,4.5rem)]`}>
              השיעורים בקורס
            </h2>
            {course.lessons.length ? (
              <ol className="mt-8 border-b-2 border-foreground">
                {course.lessons.map((l, i) => (
                  <li key={l.id} className={`flex gap-4 py-4 text-lg ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
                    <span aria-hidden="true" className="w-7 shrink-0 font-bold text-muted tabular-nums">
                      {i + 1}
                    </span>
                    {l.title}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-8 border-y-2 border-foreground py-8 text-lg text-muted">השיעורים יפורסמו בקרוב.</p>
            )}
            <div className="mt-8">
              <ArrowLink href="/courses">לכל הקורסים</ArrowLink>
            </div>
          </div>
        </Container>
      </section>
    </article>
  );
}
