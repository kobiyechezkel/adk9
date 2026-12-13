import { ArrowLink } from "@/components/ui/arrow-link";
import { homeContent } from "@/content/home";
import { formatPrice, lessonCount } from "@/lib/content";

const display = "font-display leading-[0.92] text-balance";

export type CourseNoticeData = {
  slug: string;
  title: string;
  /** Tier 1, the hook: Kobi writes the audience line short, in the owner's words (decisions.md #27). */
  audience: string;
  price_agorot: number | null;
  lessonCount: number;
};

/** Tier 3, what you get: price and size. */
export function courseFacts(price: number | null, lessons: number) {
  return `${price === null ? "מחיר טרם נקבע" : formatPrice(price)} · ${lessonCount(lessons)}`;
}

type Heading = "h2" | "h3";

/** Course notices as rows on paper between 2px ink rules (DESIGN.md "Course Notice"), or the empty state. */
export function CourseList({
  courses,
  className = "",
  heading: H = "h3",
}: {
  courses: CourseNoticeData[];
  className?: string;
  heading?: Heading;
}) {
  if (!courses.length) {
    return (
      <p className={`border-y-2 border-foreground py-8 text-lg text-muted ${className}`}>
        הקורסים בהכנה ויעלו לכאן בקרוב.
      </p>
    );
  }
  return (
    <ul className={`border-b-2 border-foreground ${className}`}>
      {courses.map((course) => (
        <li
          key={course.slug}
          className="grid gap-x-8 gap-y-2 border-t-2 border-foreground py-6 sm:grid-cols-[minmax(0,14rem)_1fr] sm:py-8"
        >
          {course.audience ? (
            <p className={`${display} text-hook text-brand`}>{course.audience}</p>
          ) : (
            <span aria-hidden="true" className="hidden sm:block" />
          )}
          <div>
            <H className={`${display} text-title`}>{course.title}</H>
            <p className="mt-2 text-lg font-bold tabular-nums">{courseFacts(course.price_agorot, course.lessonCount)}</p>
            <div className="mt-4">
              <ArrowLink href={`/courses/${course.slug}`}>{`לפרטי ${course.title}`}</ArrowLink>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "What every course includes": a checklist under a Karantina title. Boxed in 2px ink on paper; bare inside a sheet. */
export function IncludedBox({
  className = "",
  boxed = true,
  heading: H = "h3",
}: {
  className?: string;
  boxed?: boolean;
  heading?: Heading;
}) {
  const c = homeContent.courses;
  return (
    <div className={`self-start ${boxed ? "border-2 border-foreground p-6 sm:p-8" : ""} ${className}`}>
      <H className={`${display} text-title`}>{c.includedTitle}</H>
      <ul className="mt-4 divide-y divide-line">
        {c.included.map((item) => (
          <li key={item} className="flex items-start gap-3 py-3 text-lg">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 size-6 shrink-0 text-foreground">
              <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
