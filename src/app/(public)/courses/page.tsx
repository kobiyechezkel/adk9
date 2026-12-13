import type { Metadata } from "next";
import { CourseList, IncludedBox } from "@/components/course-notice";
import { Container } from "@/components/ui/layout";
import { homeContent } from "@/content/home";
import { getPublishedCourses } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "קורסים ותוכניות",
  description: homeContent.doors.courses.body,
};

/** Published courses as course notices on paper (design §7). Cached read; Kobi's changes expire the 'content' tag. */
export default async function CoursesPage() {
  const courses = await getPublishedCourses();
  return (
    <section aria-labelledby="page-title" className="py-12 sm:py-20">
      <Container className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h1 id="page-title" className="font-display text-[clamp(3rem,2.2rem+3vw,4.5rem)] leading-[0.92] text-balance">
            הקורסים
          </h1>
          <p className="mt-3 max-w-[56ch] text-lg leading-relaxed text-muted">{homeContent.doors.courses.body}</p>
          <CourseList courses={courses} heading="h2" className="mt-8" />
        </div>
        <IncludedBox heading="h2" className="lg:col-span-4 lg:col-start-9 lg:mt-24" />
      </Container>
    </section>
  );
}
