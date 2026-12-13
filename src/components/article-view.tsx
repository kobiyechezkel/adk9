import Image from "next/image";
import { Sheet, TabFringe } from "@/components/notice";
import { ShareButton } from "@/components/share-button";
import { ArrowLink } from "@/components/ui/arrow-link";
import { Container } from "@/components/ui/layout";
import { coverUrl, formatDate, toParagraphs } from "@/lib/content";

export type ArticleViewData = {
  title: string;
  body: string;
  cover_path: string | null;
  cover_alt: string;
  /** Null in Kobi's preview of an article never published. */
  published_at: string | null;
};

/**
 * The article body, shared by the public /articles/[slug] and Kobi's admin preview. Fetches nothing.
 * The article is one notice pinned on the wall (decisions: surface brief "Taped sheet on the wall"):
 * title, date, cover, the text, share, then the tear-off pair. No tilt: a long text sheet stays straight.
 * The text is plain: paragraphs split on blank lines and rendered as React text, so nothing becomes HTML.
 */
export function ArticleView({ article, share = true }: { article: ArticleViewData; /** Off in the admin preview, whose address is not the public one. */ share?: boolean }) {
  const cover = article.cover_path ? coverUrl(article.cover_path) : null;
  return (
    <section className="on-wall">
      <Container className="pt-8 pb-16 sm:pt-10 lg:pt-12 lg:pb-20">
        <Sheet as="article" className="mx-auto max-w-[50rem] px-4 pt-7 sm:px-8 sm:pt-10 lg:px-12">
          <header className="mx-auto max-w-[34rem]">
            <h1 className="font-display text-[clamp(2.75rem,1.9rem+3.4vw,4.5rem)] leading-[0.92] text-balance">{article.title}</h1>
            {article.published_at && (
              <p className="mt-3 text-muted">
                <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>
              </p>
            )}
          </header>

          {cover && (
            // Full sheet width: the sheet's padding is pulled back so the picture meets both edges.
            <div className="relative -mx-4 mt-6 aspect-[3/2] bg-surface sm:-mx-8 lg:-mx-12">
              <Image src={cover} alt={article.cover_alt} fill priority sizes="(min-width: 52rem) 50rem, 100vw" className="object-cover" />
            </div>
          )}

          <div className="mx-auto mt-8 max-w-[34rem] space-y-5 text-lg leading-relaxed">
            {toParagraphs(article.body).map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                {p}
              </p>
            ))}
          </div>

          <div className="mx-auto mt-10 max-w-[34rem]">
            {share && <ShareButton title={article.title} className="mb-10" />}
            <p className="text-xl leading-snug font-bold text-balance">
              רוצים עזרה עם הכלב שלכם? אפשר לבקש מקובי בדיקת התאמה לאילוף, או ללמוד בקצב שלכם בקורס.
            </p>
          </div>
          <TabFringe className="mt-6" />
        </Sheet>
        <div className="mx-auto mt-10 max-w-[50rem]">
          <ArrowLink href="/articles" onWall>
            לכל המאמרים
          </ArrowLink>
        </div>
      </Container>
    </section>
  );
}
