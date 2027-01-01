import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { ButtonLink } from "@/components/ui/button-link";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/content";
import { activeAccess, TRIAL_LESSONS, trialPicks } from "@/lib/learn";
import { getTrialCourses } from "@/lib/catalog";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "הלמידה שלי", robots: { index: false } };

export default function LearnPage() {
  return (
    <AreaPage title="הלמידה שלי">
      <Suspense fallback={<AreaPending />}>
        <Learn />
      </Suspense>
    </AreaPage>
  );
}

async function Learn() {
  const user = await requireUser("/learn");
  const firstName = user.fullName?.split(/\s+/)[0];
  const [access, picks, catalog] = await Promise.all([activeAccess(user.id), trialPicks(user.id), getTrialCourses()]);
  // Lessons of a bought course are reached through the course itself.
  const free = catalog
    .filter((c) => !access.has(c.id))
    .flatMap((c) => c.lessons.filter((l) => picks.has(l.id)).map((l) => ({ ...l, course: c })));

  // Courses RLS returns published courses only, so a closed or archived course drops out here.
  const supabase = await createSupabaseServerClient();
  const { data: courses, error } = access.size
    ? await supabase.from("courses").select("id, slug, title").in("id", [...access.keys()]).order("sort_order")
    : { data: [], error: null };
  if (error) throw new Error(`learn: courses read failed: ${error.message}`);

  return (
    <>
      <p className="text-xl leading-relaxed">{firstName ? `שלום, ${firstName}.` : "שלום."}</p>
      {courses.length ? (
        <ul className="mt-8 border-b-2 border-foreground">
          {courses.map((c, i) => {
            const ends = access.get(c.id);
            return (
              <li key={c.id} className={`py-5 ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
                <Link href={`/learn/${c.slug}`} className="text-2xl font-bold underline decoration-2 underline-offset-[0.2em]">
                  {c.title}
                </Link>
                <p className="mt-1 text-muted">{ends ? `גישה עד ${formatDate(ends)}` : "גישה ללא הגבלת זמן"}</p>
              </li>
            );
          })}
        </ul>
      ) : free.length ? null : (
        <p className="mt-3 text-lg leading-relaxed text-muted">
          עדיין אין לך קורס פתוח. אפשר להתחיל עם {TRIAL_LESSONS} שיעורים חינם. אם כבר שילמת והקורס לא מופיע, כתבו לנו ונסדר את זה.
        </p>
      )}
      {free.length > 0 && (
        <section aria-labelledby="free-title" className="mt-10">
          <h2 id="free-title" className="text-2xl font-bold">
            השיעורים החינמיים שלך
          </h2>
          <ul className="mt-4 border-b-2 border-foreground">
            {free.map((l, i) => (
              <li key={l.id} className={`py-4 ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
                <Link href={`/learn/${l.course.slug}/${l.slug}`} className="inline-flex min-h-11 items-center text-lg font-bold underline decoration-2 underline-offset-[0.2em]">
                  {l.title}
                </Link>
                <p className="text-muted">{l.course.title}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {picks.size < TRIAL_LESSONS && (
        <div className="mt-6">
          <ButtonLink href="/free">{picks.size ? "לבחירת עוד שיעורים חינם" : `לבחירת ${TRIAL_LESSONS} שיעורים חינם`}</ButtonLink>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-x-8">
        <ArrowLink href="/courses">לכל הקורסים</ArrowLink>
        <ArrowLink href="/account">החשבון שלי</ArrowLink>
      </div>
    </>
  );
}
