import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { requireAdmin } from "@/lib/auth/session";
import { formatPrice, lessonCount } from "@/lib/content";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createCourse, moveCourse } from "./actions";
import { ContentList } from "./content-list";
import { NewItemForm } from "./new-item-form";

export const metadata: Metadata = { title: "קורסים | ניהול", robots: { index: false } };

export default function Page() {
  return (
    <AreaPage title="קורסים">
      <Suspense fallback={<AreaPending />}>
        <Courses />
      </Suspense>
    </AreaPage>
  );
}

async function Courses() {
  await requireAdmin("/admin/courses");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("courses")
    .select("id, title, status, price_agorot, lessons(count)")
    .order("sort_order")
    .order("created_at");
  if (error) console.error(JSON.stringify({ at: "adminCourses", error: error.message }));

  const items = (data ?? []).map((c) => ({
    id: c.id,
    href: `/admin/courses/${c.id}`,
    title: c.title,
    status: c.status,
    meta: [c.price_agorot === null ? "בלי מחיר" : formatPrice(c.price_agorot), lessonCount(c.lessons[0]?.count ?? 0)],
  }));

  return (
    <>
      {error ? (
        <p role="alert" className="border-2 border-brand p-3 font-bold text-brand">
          לא ניתן לטעון את הקורסים כעת. נסו לרענן את הדף.
        </p>
      ) : (
        <ContentList
          items={items}
          move={moveCourse}
          label="הקורסים, לפי הסדר באתר"
          empty="עוד אין קורסים. אפשר ליצור את הראשון בכפתור שלמטה, והוא יישמר כטיוטה."
        />
      )}
      <NewItemForm action={createCourse} heading="קורס חדש" submit="יצירת הקורס כטיוטה" opener="קורס חדש" />
    </>
  );
}
