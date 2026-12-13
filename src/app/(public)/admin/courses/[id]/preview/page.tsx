import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPending } from "@/components/area-page";
import { CourseView } from "@/components/course-view";
import { ArrowLink } from "@/components/ui/arrow-link";
import { Container } from "@/components/ui/layout";
import { requireAdmin } from "@/lib/auth/session";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "תצוגה מקדימה | ניהול", robots: { index: false } };

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Container className="py-12"><AreaPending /></Container>}>
      <Preview params={params} />
    </Suspense>
  );
}

/**
 * Kobi's preview (design §6): the public CourseView, read through his admin session so drafts show.
 * Drafts are included; archived lessons are not, since the public page never lists them.
 */
async function Preview({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await requireAdmin(`/admin/courses/${id}/preview`);

  const supabase = await createSupabaseServerClient();
  const { data: course } = await supabase
    .from("courses")
    .select("title, audience, description, price_agorot, status, lessons(id, title, status)")
    .eq("id", id)
    .neq("lessons.status", "archived")
    .order("sort_order", { referencedTable: "lessons" })
    .order("created_at", { referencedTable: "lessons" })
    .maybeSingle();
  if (!course) notFound();

  const drafts = course.lessons.filter((l) => l.status === "draft").length;
  const note =
    course.status === "published"
      ? drafts
        ? `הקורס מפורסם. ${drafts === 1 ? "שיעור אחד ברשימה הוא טיוטה ולא יוצג" : `${drafts} שיעורים ברשימה הם טיוטות ולא יוצגו`} לגולשים.`
        : "הקורס מפורסם, וכך הוא נראה לגולשים."
      : course.status === "archived"
        ? "הקורס בארכיון ולא מוצג באתר."
        : "הקורס עוד לא פורסם. רק אתה רואה את הדף הזה.";

  return (
    <>
      {/* Task screen: no door pair, which on desktop would cover the "back to editing" link at the banner's end. */}
      <div role="note" data-no-sticky-doors="" className="border-b-2 border-foreground bg-surface">
        <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
          <p>
            <strong className="font-bold">תצוגה מקדימה.</strong> {note}
          </p>
          <ArrowLink href={`/admin/courses/${id}`}>חזרה לעריכה</ArrowLink>
        </Container>
      </div>
      <CourseView course={course} />
    </>
  );
}
