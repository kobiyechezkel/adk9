import { PinOnScroll } from "@/components/pin-on-scroll";
import { Sheet, Stamp, TabFringe, TearTab } from "@/components/notice";
import { HERO_TABS_ID } from "@/components/sticky-doors";
import Image from "next/image";
import { ArrowLink } from "@/components/ui/arrow-link";
import { Container } from "@/components/ui/layout";
import { CourseList, IncludedBox, courseFacts } from "@/components/course-notice";
import { approvedStories, homeContent as c } from "@/content/home";
import { getPublishedCourses } from "@/lib/catalog";

/**
 * Shortcut to "הלמידה שלי" for a returning, signed-in student.
 * TODO(S3): render a link to /learn when a session exists. Renders nothing for now.
 */
function ReturningStudentShortcut() {
  return null;
}

const display = "font-display leading-[0.92] text-balance";
const sectionHeading = `${display} text-[clamp(2.75rem,1.9rem+3vw,4.5rem)]`;

export default async function Home() {
  // The home page must load even when the catalog read fails; it then shows no courses until the next revalidation (15 min).
  const courses = await getPublishedCourses().catch((error: unknown) => {
    console.error(error);
    return [];
  });
  const first = courses[0];

  return (
    <>
      <ReturningStudentShortcut />
      <PinOnScroll />

      {/* The board: Kobi's notice, the free-trial half-sheet and the first published course. */}
      <section aria-labelledby="hero-title" className="on-wall">
        <Container className="grid items-start gap-x-10 gap-y-12 pt-5 pb-16 sm:pt-8 lg:grid-cols-12 lg:pt-10 lg:pb-20">
          <Sheet className="px-4 pt-4 sm:px-6 sm:pt-6 lg:col-span-7 lg:px-8 lg:pt-8">
            <div className="relative">
              {/* Portrait source (3:4). 5:3, then 3:2 at lg, positioned at 22%: Kobi's hair and
                  the dog's ear tips stay in at the top, and the dog's face sits clear of the stamp
                  (a shallower 2:1 frame drops the face into the stamp's corner). */}
              <div className="relative aspect-[5/3] w-full overflow-hidden bg-surface lg:aspect-auto lg:h-[clamp(15rem,36svh,26rem)]">
                <Image
                  src={c.hero.imageSrc}
                  alt={c.hero.imageAlt}
                  fill
                  loading="eager"
                  fetchPriority="high"
                  sizes="(min-width:1024px) 640px, 100vw"
                  className="object-cover [object-position:50%_22%]"
                />
              </div>
              {/* Bottom end corner at every size: over the dog's collar, never a face. */}
              <Stamp lines={c.hero.stamp} className="absolute -bottom-7 end-2 bg-background sm:end-4" />
            </div>
            {/* Below lg the stamp sits beside the first line (end padding); from lg the headline
                starts below the stamp instead, so it keeps its full width. */}
            <h1
              id="hero-title"
              className={`${display} mt-5 pe-24 text-[clamp(3.25rem,1.4rem+5vw,6rem)] sm:pe-28 lg:mt-8 lg:pe-0 lg:text-[clamp(3.5rem,2rem+2.4vw,5rem)]`}
            >
              {c.hero.titleStart} <span className="text-brand">{c.hero.titleKey}</span>.
            </h1>
            <p className="mt-3 max-w-[58ch] text-[1.0625rem] leading-relaxed text-muted lg:text-xl">
              {c.hero.subtitle}
            </p>
            <p className="mt-3 text-end font-display text-2xl leading-none text-brand">{c.hero.signoff}</p>
            <TabFringe free id={HERO_TABS_ID} className="mt-4" />
          </Sheet>

          <div className="grid gap-12 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:gap-16 lg:pt-6">
            <Sheet pin tilt={1} className="p-6 lg:me-6">
              <p className={`${display} text-board`}>
                {c.freeNote.title} <span className="text-brand">{c.freeNote.titleKey}</span>
              </p>
              <p className="mt-3 text-lg leading-relaxed text-muted">{c.freeNote.body}</p>
              <div className="mt-4">
                <ArrowLink href="/free">{c.freeNote.linkLabel}</ArrowLink>
              </div>
            </Sheet>

            {/* The first published course hangs below the free-trial sheet (decisions.md #27); the hero sheet is height-capped so its tabs stay in the first viewport. */}
            {first && (
              <Sheet pin tilt={-0.8} className="overflow-hidden lg:ms-10">
                {first.audience && (
                  <div className="border-b-2 border-foreground bg-surface px-6 py-3">
                    <p className={`${display} text-hook text-brand`}>{first.audience}</p>
                  </div>
                )}
                <div className="p-6">
                  <p className={`${display} text-title`}>{first.title}</p>
                  <p className="mt-2 text-lg font-bold tabular-nums">{courseFacts(first.price_agorot, first.lessonCount)}</p>
                  <div className="mt-4">
                    <ArrowLink href={`/courses/${first.slug}`}>{`לפרטי ${first.title}`}</ArrowLink>
                  </div>
                </div>
              </Sheet>
            )}
          </div>
        </Container>
      </section>

      {/* A letter from Kobi. */}
      <section aria-labelledby="about-title" className="py-20 sm:py-28">
        <Container className="grid items-center gap-10 lg:grid-cols-12">
          <div className="relative aspect-[4/5] w-full max-w-[15rem] overflow-hidden bg-surface sm:max-w-sm lg:col-span-4">
            <Image
              src={c.about.imageSrc}
              alt={c.about.imageAlt}
              fill
              sizes="(min-width:640px) 384px, 240px"
              className="object-cover"
            />
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <h2 id="about-title" className={sectionHeading}>
              {c.about.title}
            </h2>
            <div className="mt-6 max-w-[62ch] space-y-4 text-lg leading-relaxed sm:text-xl">
              {c.about.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <p className="mt-6 font-display text-4xl leading-none text-brand">{c.about.signoff}</p>
            <div className="mt-6">
              <ArrowLink href="/about#method">{c.about.linkLabel}</ArrowLink>
            </div>
          </div>
        </Container>
      </section>

      {/* Two doors, equal weight. */}
      <section aria-labelledby="doors-title" className="on-wall py-20 sm:py-24">
        <Container>
          <h2 id="doors-title" className={`${sectionHeading} text-white`}>
            {c.doors.title}
          </h2>
          <ul className="mt-12 grid gap-12 md:grid-cols-2 md:gap-8">
            {(
              [
                ["assessment", c.doors.assessment, 0.6],
                ["courses", c.doors.courses, -0.6],
              ] as const
            ).map(([kind, door, tilt]) => (
              <Sheet pin as="li" key={kind} tilt={tilt} className="flex flex-col px-6 pt-8 sm:px-8">
                <h3 className={`${display} text-door`}>{door.title}</h3>
                <p className="mt-3 mb-8 max-w-[48ch] text-lg leading-relaxed text-muted">{door.body}</p>
                {/* A single door, not a pair: it must not retract the sticky bar, or mobile would show one action without the other. */}
                <div className="perforation mt-auto flex pt-3">
                  <TearTab kind={kind} />
                </div>
              </Sheet>
            ))}
          </ul>
        </Container>
      </section>

      {/* Courses: fixed three-tier rows (hook / name / what you get). */}
      <section aria-labelledby="courses-title" className="py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="courses-title" className={sectionHeading}>
                {c.courses.title}
              </h2>
              {courses.length > 0 && <ArrowLink href="/courses">{c.courses.allLabel}</ArrowLink>}
            </div>
            <CourseList courses={courses} className="mt-8" />
          </div>
          <IncludedBox className="lg:col-span-4 lg:col-start-9 lg:mt-24" />
        </Container>
      </section>

      {/* Student stories: only approved, published stories */}
      {approvedStories.length > 0 && (
        <section aria-labelledby="stories-title" className="bg-surface py-20">
          <Container>
            <h2 id="stories-title" className={sectionHeading}>
              {c.stories.title}
            </h2>
            <ul className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {approvedStories.slice(0, 3).map((story, i) => (
                <Sheet pin as="li" key={story.id} tilt={i % 2 ? -0.6 : 0.6} className="p-6">
                  <blockquote className="text-lg leading-relaxed">{story.quote}</blockquote>
                  <p className="mt-4 font-bold">
                    {story.name} ו{story.dogName}
                  </p>
                </Sheet>
              ))}
            </ul>
            <div className="mt-8">
              <ArrowLink href="/student-stories">{c.stories.linkLabel}</ArrowLink>
            </div>
          </Container>
        </section>
      )}

      {/* Closing notice. */}
      <section aria-labelledby="closing-title" className="on-wall py-20 sm:py-24">
        <Container>
          <Sheet pin className="mx-auto max-w-2xl px-5 pt-10 text-center sm:px-10">
            <h2 id="closing-title" className={sectionHeading}>
              {c.closing.title}
            </h2>
            <p className="mx-auto mt-4 max-w-[46ch] text-lg leading-relaxed text-muted">{c.closing.body}</p>
            <TabFringe free className="mt-8" />
          </Sheet>
        </Container>
      </section>
    </>
  );
}
