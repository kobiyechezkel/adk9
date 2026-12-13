import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/layout";
import { getPublishedArticles, type ArticleCard } from "@/lib/catalog";
import { coverUrl, formatDate } from "@/lib/content";

const INTRO = "טיפים והסברים של קובי על אילוף ועל החיים עם כלב בבית.";

export const metadata: Metadata = { title: "מאמרים", description: INTRO };

/** Published articles, newest first, as a ruled index on paper (surface brief: "Ruled rows with cover"). Cached read. */
export default async function ArticlesPage() {
  const articles = await getPublishedArticles();
  return (
    <section aria-labelledby="page-title" className="py-12 sm:py-20">
      <Container>
        <div className="lg:w-2/3">
          <h1 id="page-title" className="font-display text-[clamp(3rem,2.2rem+3vw,4.5rem)] leading-[0.92] text-balance">
            מאמרים
          </h1>
          <p className="mt-3 max-w-[56ch] text-lg leading-relaxed text-muted">{INTRO}</p>
          {articles.length ? (
            <ul className="mt-8 border-b-2 border-foreground">
              {articles.map((a, i) => (
                <Row key={a.slug} article={a} first={i === 0} />
              ))}
            </ul>
          ) : (
            <p className="mt-8 border-y-2 border-foreground py-8 text-lg text-muted">המאמרים בכתיבה ויעלו לכאן בקרוב.</p>
          )}
        </div>
      </Container>
    </section>
  );
}

function Row({ article, first }: { article: ArticleCard; first: boolean }) {
  const cover = article.cover_path ? coverUrl(article.cover_path) : null;
  return (
    <li className={first ? "border-t-2 border-foreground" : "border-t border-line"}>
      <Link href={`/articles/${article.slug}`} className="group flex items-start gap-4 py-5 sm:gap-6 sm:py-6">
        <div className="relative aspect-[4/3] w-24 shrink-0 bg-surface sm:w-40">
          {cover ? (
            <Image src={cover} alt="" fill sizes="(min-width: 40rem) 10rem, 6rem" className="object-cover" />
          ) : (
            // The Photo Slot's inset frame, without a label: the title beside it names the row.
            <span aria-hidden="true" className="absolute inset-1.5 border border-line" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          {article.published_at && (
            <p className="text-sm text-muted">
              <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>
            </p>
          )}
          <h2 className="mt-1 font-display text-[clamp(1.875rem,1.5rem+1.2vw,2.25rem)] leading-[0.92] text-balance group-hover:text-brand">
            {article.title}
          </h2>
          {article.summary && <p className="mt-2 line-clamp-3 leading-relaxed text-muted">{article.summary}</p>}
        </div>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-8 size-5 shrink-0 text-brand transition-transform group-hover:-translate-x-0.5">
          <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </Link>
    </li>
  );
}
