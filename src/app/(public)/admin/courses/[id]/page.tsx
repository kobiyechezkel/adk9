import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaBand, AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireAdmin } from "@/lib/auth/session";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createLesson, moveLesson } from "../actions";
import { ContentList } from "../content-list";
import { NewItemForm } from "../new-item-form";
import { CourseEditor } from "./course-form";

export const metadata: Metadata = { title: "קורס | ניהול", robots: { index: false } };

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<AreaPage title="קורס"><AreaPending /></AreaPage>}>
      <Course params={params} />
    </Suspense>
  );
}

async function Course({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await requireAdmin(`/admin/courses/${id}`);

  const supabase = await createSupabaseServerClient();
  const { data: course } = await supabase
    .from("courses")
    .select(
      "id, title, slug, description, audience, price_agorot, status, lessons(id, title, status, sort_order, created_at, current_video_id, attempts:videos!videos_lesson_id_fkey(status, created_at))",
    )
    .eq("id", id)
    .order("sort_order", { referencedTable: "lessons" })
    .order("created_at", { referencedTable: "lessons" })
    .maybeSingle();
  if (!course) notFound();

  const lessons = course.lessons.map((l) => {
    const latest = [...l.attempts].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    return {
      id: l.id,
      href: `/admin/courses/${id}/lessons/${l.id}`,
      title: l.title,
      status: l.status,
      meta: [latest?.status === "pending" ? "סרטון בעיבוד" : l.current_video_id ? "יש סרטון" : "אין סרטון"],
    };
  });

  return (
    <>
      <AreaPage title={course.title} lead={<ArrowLink href="/admin/courses">כל הקורסים</ArrowLink>}>
        <CourseEditor
          course={{
            id: course.id,
            title: course.title,
            slug: course.slug,
            description: course.description,
            audience: course.audience,
            price: course.price_agorot === null ? "" : (course.price_agorot / 100).toFixed(course.price_agorot % 100 ? 2 : 0),
            status: course.status,
          }}
        />
      </AreaPage>
      <AreaBand labelledBy="lessons-title">
        <h2 id="lessons-title" className="mb-4 font-display text-[2.75rem] leading-[0.92]">
          השיעורים בקורס
        </h2>
        <ContentList
          items={lessons}
          move={moveLesson}
          label="השיעורים, לפי הסדר בקורס"
          empty="עוד אין שיעורים בקורס. אפשר להוסיף את הראשון בכפתור שלמטה."
        />
        <NewItemForm action={createLesson.bind(null, id)} heading="שיעור חדש" submit="יצירת השיעור כטיוטה" opener="הוספת שיעור" withSlug={false} />
      </AreaBand>
    </>
  );
}
