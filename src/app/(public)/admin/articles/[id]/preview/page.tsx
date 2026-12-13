import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPending } from "@/components/area-page";
import { ArticleView } from "@/components/article-view";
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

const NOTE = {
  published: "המאמר מפורסם, וכך הוא נראה לגולשים.",
  draft: "המאמר עוד לא פורסם. רק אתה רואה את הדף הזה.",
  archived: "המאמר בארכיון ולא מוצג באתר.",
};

/** Kobi's preview (design §6): the public ArticleView, read through his admin session so drafts show. */
async function Preview({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await requireAdmin(`/admin/articles/${id}/preview`);

  const supabase = await createSupabaseServerClient();
  const { data: article } = await supabase
    .from("articles")
    .select("title, body, cover_path, cover_alt, published_at, status")
    .eq("id", id)
    .maybeSingle();
  if (!article) notFound();

  return (
    <>
      {/* Task screen: no door pair, which on desktop would cover the "back to editing" link at the banner's end. */}
      <div role="note" data-no-sticky-doors="" className="border-b-2 border-foreground bg-surface">
        <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
          <p>
            <strong className="font-bold">תצוגה מקדימה.</strong> {NOTE[article.status]}
          </p>
          <ArrowLink href={`/admin/articles/${id}`}>חזרה לעריכה</ArrowLink>
        </Container>
      </div>
      <ArticleView article={article} share={false} />
    </>
  );
}
