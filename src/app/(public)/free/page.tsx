import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { ButtonLink } from "@/components/ui/button-link";
import { startFreeCta } from "@/config/site";
import { getCurrentUser } from "@/lib/auth/session";
import { getTrialCourses } from "@/lib/catalog";
import { activeAccess, TRIAL_LESSONS, trialPicks } from "@/lib/learn";
import { LessonPick } from "./lesson-pick";

export const metadata: Metadata = {
  title: "5 שיעורים חינם",
  description: "נרשמים, בוחרים 5 שיעורים מכל הקורסים ולומדים אותם בלי לשלם.",
};

export default function FreePage() {
  return (
    <AreaPage title="5 שיעורים חינם" doors>
      <p className="text-xl leading-relaxed">
        בוחרים 5 שיעורים ולומדים אותם בלי לשלם. אפשר לחלק אותם בין הקורסים איך שרוצים.
      </p>
      <section id="lessons" aria-labelledby="lessons-title" className="mt-10 scroll-mt-24">
        <h2 id="lessons-title" className="text-2xl font-bold">
          בחירת שיעורים
        </h2>
        <Suspense fallback={<AreaPending />}>
          <Picker />
        </Suspense>
      </section>
    </AreaPage>
  );
}

async function Picker() {
  const [user, courses] = await Promise.all([getCurrentUser(), getTrialCourses()]);
  const [access, picks] = user
    ? await Promise.all([activeAccess(user.id), trialPicks(user.id)])
    : [new Map<string, string | null>(), new Set<string>()];
  const left = Math.max(0, TRIAL_LESSONS - picks.size);

  return (
    <>
      {user ? (
        <div className="mt-3 border-2 border-foreground px-4 py-3 text-lg leading-relaxed">
          <p role="status" className="font-bold tabular-nums">{`בחרת ${picks.size} מתוך ${TRIAL_LESSONS} שיעורים`}</p>
          <p>{left ? "הבחירה קבועה: אחרי האישור אי אפשר להחליף שיעור." : "כל הבחירות נוצלו. השיעורים שבחרת נשארים פתוחים לך."}</p>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
          <ButtonLink href={startFreeCta.href}>להרשמה ולבחירת שיעורים</ButtonLink>
          <ArrowLink href="/login?next=%2Ffree">כבר יש לי חשבון</ArrowLink>
        </div>
      )}

      {courses.length === 0 && <p className="mt-8 border-y-2 border-foreground py-8 text-lg text-muted">השיעורים יפורסמו בקרוב.</p>}
      {courses.map((course) => {
        const owned = access.has(course.id);
        return (
          <section key={course.id} aria-labelledby={`course-${course.slug}`} className="mt-10">
            <h3 id={`course-${course.slug}`} className="font-display text-title leading-[0.92] text-balance">
              {course.title}
            </h3>
            {owned && <p className="mt-2 text-muted">הקורס כולו פתוח לך, ולא צריך לבחור ממנו.</p>}
            <ol className="mt-4 border-b-2 border-foreground">
              {course.lessons.map((lesson, i) => {
                const open = owned || picks.has(lesson.id);
                return (
                  <li
                    key={lesson.id}
                    className={`flex items-center justify-between gap-4 py-3 text-lg ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}
                  >
                    <span className={open ? "font-bold" : undefined}>{lesson.title}</span>
                    {user && (open || left > 0) && (
                      <div className="shrink-0">
                        <LessonPick lessonId={lesson.id} title={lesson.title} href={`/learn/${course.slug}/${lesson.slug}`} open={open} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            {!owned && (
              <div className="mt-4">
                <ArrowLink href={`/courses/${course.slug}`}>{`לפרטי ${course.title}`}</ArrowLink>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
