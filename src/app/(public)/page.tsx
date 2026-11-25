import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import { ImagePlaceholder } from "@/components/ui/image-placeholder";
import { Container, Section } from "@/components/ui/layout";
import { coursesCta, primaryCta } from "@/config/site";
import { approvedStories, homeContent as c } from "@/content/home";

function PrimaryActions({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
      <ButtonLink href={primaryCta.href}>{primaryCta.label}</ButtonLink>
      <ButtonLink href={coursesCta.href} variant="secondary">
        {coursesCta.label}
      </ButtonLink>
    </div>
  );
}

/**
 * Shortcut to "הלמידה שלי" for a returning, signed-in student.
 * TODO(S3): render a link to /learn when a session exists. Renders nothing for now.
 */
function ReturningStudentShortcut() {
  return null;
}

export default function Home() {
  return (
    <>
      <ReturningStudentShortcut />

      {/* Hero */}
      <section aria-labelledby="hero-title" className="py-10 sm:py-16">
        <Container className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <h1 id="hero-title" className="text-4xl font-extrabold leading-tight sm:text-5xl">
              {c.hero.title}
            </h1>
            <p className="mt-4 max-w-prose text-lg text-muted">{c.hero.subtitle}</p>
            <PrimaryActions className="mt-8" />
          </div>
          <ImagePlaceholder label={c.hero.imageLabel} />
        </Container>
      </section>

      {/* Meet Kobi + method */}
      <Section labelledBy="about-title" className="bg-surface">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <ImagePlaceholder label={c.about.imageLabel} ratio="aspect-square" className="max-w-md" />
          <div>
            <h2 id="about-title" className="text-3xl font-bold">
              {c.about.title}
            </h2>
            <p className="mt-4 max-w-prose text-lg text-muted">{c.about.body}</p>
            <Link href="/about#method" className="mt-6 inline-block font-semibold text-brand underline underline-offset-4">
              {c.about.linkLabel}
            </Link>
          </div>
        </div>
      </Section>

      {/* Puppy course */}
      <Section labelledBy="puppy-title">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <h2 id="puppy-title" className="text-3xl font-bold">
              {c.puppyCourse.title}
            </h2>
            <p className="mt-4 max-w-prose text-lg text-muted">{c.puppyCourse.body}</p>
            <ButtonLink href="/courses/puppy-training" variant="secondary" className="mt-6">
              {c.puppyCourse.linkLabel}
            </ButtonLink>
          </div>
          <ImagePlaceholder label={c.puppyCourse.imageLabel} />
        </div>
      </Section>

      {/* Student stories: only approved, published stories */}
      {approvedStories.length > 0 && (
        <Section labelledBy="stories-title" className="bg-surface">
          <h2 id="stories-title" className="text-3xl font-bold">
            {c.stories.title}
          </h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {approvedStories.slice(0, 3).map((story) => (
              <li key={story.id} className="rounded-card border border-line bg-background p-6">
                <blockquote className="text-lg">{story.quote}</blockquote>
                <p className="mt-4 font-semibold">
                  {story.name} ו{story.dogName}
                </p>
              </li>
            ))}
          </ul>
          <Link href="/student-stories" className="mt-6 inline-block font-semibold text-brand underline underline-offset-4">
            {c.stories.linkLabel}
          </Link>
        </Section>
      )}

      {/* Closing CTA */}
      <Section labelledBy="closing-title">
        <div className="rounded-card bg-brand px-6 py-10 text-center text-brand-contrast sm:px-12">
          <h2 id="closing-title" className="text-3xl font-bold">
            {c.closing.title}
          </h2>
          <p className="mx-auto mt-4 max-w-prose text-lg">{c.closing.body}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href={primaryCta.href} variant="secondary" className="border-brand-contrast bg-brand-contrast">
              {primaryCta.label}
            </ButtonLink>
            <ButtonLink
              href={coursesCta.href}
              variant="secondary"
              className="border-brand-contrast text-brand-contrast hover:bg-brand-hover"
            >
              {coursesCta.label}
            </ButtonLink>
          </div>
        </div>
      </Section>
    </>
  );
}
