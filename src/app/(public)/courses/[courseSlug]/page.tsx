import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CourseView } from "@/components/course-view";
import { getPublishedCourse } from "@/lib/catalog";
import { articleSummary, isValidSlug } from "@/lib/content";
import { metadataBaseUrl } from "@/lib/site-url";

type Params = Promise<{ courseSlug: string }>;

async function findCourse(slug: string) {
  return isValidSlug(slug) ? getPublishedCourse(slug) : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { courseSlug } = await params;
  const course = await findCourse(courseSlug);
  if (!course) return { title: "הקורס לא נמצא", robots: { index: false } };
  const description = articleSummary("", course.description) || course.audience || undefined;
  const url = `/courses/${course.slug}`;
  // Relative URLs need the root layout's metadataBase, set only from a valid NEXT_PUBLIC_SITE_URL (a Sprint 10 step).
  const hasBase = metadataBaseUrl() !== null;
  return {
    title: course.title,
    description,
    ...(hasBase && { alternates: { canonical: url } }),
    openGraph: { title: course.title, description, type: "website", ...(hasBase && { url }) },
  };
}

/**
 * No generateStaticParams (Cache Components fails the build on an empty list): params are read
 * inside Suspense, so an unknown slug shows the not-found screen with noindex at status 200 (decisions.md #26).
 */
export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="on-wall min-h-[60svh]" />}>
      <Course params={params} />
    </Suspense>
  );
}

async function Course({ params }: { params: Params }) {
  const { courseSlug } = await params;
  const course = await findCourse(courseSlug);
  if (!course) notFound();
  // The same button for every visitor, so the page stays cached; checkout decides whether they already have access.
  return <CourseView course={course} checkoutHref={`/checkout/${course.slug}`} />;
}
