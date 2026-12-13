import { buttonClasses } from "@/components/ui/button-link";
import { Container } from "@/components/ui/layout";
import { formatPrice, lessonCount, toParagraphs } from "@/lib/content";

export type CourseViewData = {
  title: string;
  audience: string;
  description: string;
  price_agorot: number | null;
  lessons: { id: string; title: string }[];
};

/**
 * The course page body, shared by Kobi's admin preview and (checkpoint c) the public /courses/[courseSlug].
 * Takes plain data and fetches nothing, so each caller decides which rows it may show.
 * Plain paper layout for now; its public styling is designed in checkpoint (c).
 */
export function CourseView({ course }: { course: CourseViewData }) {
  const paragraphs = toParagraphs(course.description);
  return (
    <article aria-labelledby="course-title" className="py-12 sm:py-16">
      <Container>
        <div className="max-w-[62ch]">
          <h1 id="course-title" className="font-display text-[clamp(3rem,2.2rem+3vw,4.5rem)] leading-[0.92] text-balance">
            {course.title}
          </h1>
          {course.audience && <p className="mt-4 text-xl leading-relaxed">{course.audience}</p>}
          <p className="mt-4 text-lg font-bold tabular-nums">
            {course.price_agorot === null ? "מחיר טרם נקבע" : formatPrice(course.price_agorot)}
            <span className="font-normal text-muted"> · {lessonCount(course.lessons.length)}</span>
          </p>

          {/* Trial (Sprint 6) and purchase (Sprint 7) are placeholders: shown as the pair, not yet pressable. */}
          <div className="mt-6 grid grid-cols-2 gap-2">
            <span aria-disabled="true" className={buttonClasses("primary", "md", "cursor-not-allowed opacity-60")}>
              רכישת הקורס
            </span>
            <span aria-disabled="true" className={buttonClasses("secondary", "md", "cursor-not-allowed opacity-60")}>
              ניסיון בחינם
            </span>
          </div>
          <p className="mt-2 text-sm text-muted">הרכישה והניסיון יתאפשרו בקרוב.</p>

          {paragraphs.length > 0 && (
            <div className="mt-10 space-y-4 text-lg leading-relaxed">
              {paragraphs.map((p, i) => (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>
          )}

          <h2 className="mt-12 font-display text-[2.75rem] leading-[0.92]">השיעורים בקורס</h2>
          {course.lessons.length ? (
            <ol className="mt-4 border-b-2 border-foreground">
              {course.lessons.map((l, i) => (
                <li key={l.id} className={`flex gap-4 py-3.5 text-lg ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
                  <span className="w-6 shrink-0 font-bold text-muted tabular-nums">{i + 1}</span>
                  {l.title}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-lg text-muted">השיעורים יפורסמו בקרוב.</p>
          )}
        </div>
      </Container>
    </article>
  );
}
