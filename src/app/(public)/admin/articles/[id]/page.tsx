import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireAdmin } from "@/lib/auth/session";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ArticleEditor } from "./article-form";

export const metadata: Metadata = { title: "מאמר | ניהול", robots: { index: false } };

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<AreaPage title="מאמר"><AreaPending /></AreaPage>}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await requireAdmin(`/admin/articles/${id}`);

  const supabase = await createSupabaseServerClient();
  const { data: article } = await supabase
    .from("articles")
    .select("id, title, slug, summary, body, cover_path, cover_alt, status")
    .eq("id", id)
    .maybeSingle();
  if (!article) notFound();

  return (
    <AreaPage title={article.title} lead={<ArrowLink href="/admin/articles">כל המאמרים</ArrowLink>}>
      <ArticleEditor article={{ ...article, cover_path: article.cover_path ?? "" }} />
    </AreaPage>
  );
}
