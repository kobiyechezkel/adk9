import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleView } from "@/components/article-view";
import { getPublishedArticle } from "@/lib/catalog";
import { coverUrl, isValidSlug } from "@/lib/content";
import { metadataBaseUrl } from "@/lib/site-url";

type Params = Promise<{ slug: string }>;

async function findArticle(slug: string) {
  return isValidSlug(slug) ? getPublishedArticle(slug) : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const article = await findArticle(slug);
  if (!article) return { title: "המאמר לא נמצא", robots: { index: false } };
  const url = `/articles/${article.slug}`;
  // Relative URLs need the root layout's metadataBase, set only from a valid NEXT_PUBLIC_SITE_URL (a Sprint 10 step).
  const hasBase = metadataBaseUrl() !== null;
  const image = article.cover_path ? coverUrl(article.cover_path) : null; // already absolute
  return {
    title: article.title,
    description: article.summary || undefined,
    ...(hasBase && { alternates: { canonical: url } }),
    openGraph: {
      title: article.title,
      description: article.summary || undefined,
      type: "article",
      ...(article.published_at && { publishedTime: article.published_at }),
      ...(hasBase && { url }),
      ...(image && { images: [{ url: image, alt: article.cover_alt }] }),
    },
  };
}

/** Same shape as /courses/[courseSlug]: params inside Suspense, unknown slug → not-found screen with noindex at 200 (decisions.md #26). */
export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="on-wall min-h-[60svh]" />}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({ params }: { params: Params }) {
  const { slug } = await params;
  const article = await findArticle(slug);
  if (!article) notFound();
  return <ArticleView article={article} />;
}
