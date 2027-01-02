import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireUser } from "@/lib/auth/session";
import { isValidSlug } from "@/lib/content";
import { activeAccess, courseGroupUrl, courseWithLessons, trialPicks } from "@/lib/learn";
import { NoAccess } from "../no-access";

export const metadata: Metadata = { title: "קורס | הלמידה שלי", robots: { index: false } };

type Params = Promise<{ courseSlug: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<AreaPage title="קורס"><AreaPending /></AreaPage>}>
      <LearnCourse params={params} />
    </Suspense>
  );
}

async function LearnCourse({ params }: { params: Params }) {
  const { courseSlug } = await params;
  const user = await requireUser(`/learn/${encodeURIComponent(courseSlug)}`);
  if (!isValidSlug(courseSlug)) notFound();
  const course = await courseWithLessons(courseSlug);
  if (!course) notFound();

  const back = <ArrowLink href="/learn">הלמידה שלי</ArrowLink>;
  if (!(await activeAccess(user.id)).has(course.id)) {
    const picks = await trialPicks(user.id);
    const opened = course.lessons.filter((l) => picks.has(l.id));
    return <NoAccess opened={opened} title={course.title} slug={course.slug} price={course.price_agorot} userId={user.id} courseId={course.id} lead={back} />;
  }
  const groupUrl = await courseGroupUrl(course.id);

  return (
    <AreaPage title={course.title} lead={back}>
      {groupUrl && (
        <p className="mb-6">
          <a href={groupUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em]">
            לקבוצת הוואטסאפ של הקורס
          </a>
        </p>
      )}
      {course.lessons.length ? (
        <ol className="border-b-2 border-foreground">
          {course.lessons.map((l, i) => (
            <li key={l.id} className={i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}>
              {/* The whole row is the link, so the tap target is the row, not just the words. */}
              <Link href={`/learn/${course.slug}/${l.slug}`} className="group flex min-h-11 gap-4 py-4 text-lg">
                <span aria-hidden="true" className="w-7 shrink-0 font-bold text-muted tabular-nums">
                  {i + 1}
                </span>
                <span className="font-semibold underline decoration-1 underline-offset-[0.2em] group-hover:decoration-2">{l.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="border-y-2 border-foreground py-8 text-lg text-muted">השיעורים יפורסמו בקרוב.</p>
      )}
    </AreaPage>
  );
}
