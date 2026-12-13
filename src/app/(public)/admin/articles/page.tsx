import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate } from "@/lib/content";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ContentList } from "../courses/content-list";
import { NewItemForm } from "../courses/new-item-form";
import { createArticle } from "./actions";

export const metadata: Metadata = { title: "מאמרים | ניהול", robots: { index: false } };

export default function Page() {
  return (
    <AreaPage title="מאמרים">
      <Suspense fallback={<AreaPending />}>
        <Articles />
      </Suspense>
    </AreaPage>
  );
}

/** Newest first; articles have no manual order, so no up/down (surface brief). */
async function Articles() {
  await requireAdmin("/admin/articles");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("articles")
    .select("id, title, status, published_at, cover_path")
    .order("created_at", { ascending: false });
  if (error) console.error(JSON.stringify({ at: "adminArticles", error: error.message }));

  const items = (data ?? []).map((a) => ({
    id: a.id,
    href: `/admin/articles/${a.id}`,
    title: a.title,
    status: a.status,
    meta: [a.published_at ? `פורסם ${formatDate(a.published_at)}` : "לא פורסם", a.cover_path ? "עם תמונה" : "בלי תמונה"],
  }));

  return (
    <>
      {error ? (
        <p role="alert" className="border-2 border-brand p-3 font-bold text-brand">
          לא ניתן לטעון את המאמרים כעת. נסו לרענן את הדף.
        </p>
      ) : (
        <ContentList
          items={items}
          label="המאמרים, החדש ביותר ראשון"
          empty="עוד אין מאמרים. אפשר ליצור את הראשון בכפתור שלמטה, והוא יישמר כטיוטה."
        />
      )}
      <NewItemForm action={createArticle} heading="מאמר חדש" submit="יצירת המאמר כטיוטה" opener="מאמר חדש" />
    </>
  );
}
