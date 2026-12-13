/**
 * Content helpers shared by admin forms, public pages and server actions.
 * Plain module: safe on client and server.
 */

/** Same pattern as the <table>_slug_format constraints in the catalog migration. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

const ILS = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS" });
const ILS_WHOLE = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS", maximumFractionDigits: 0 });

/** Whole shekels print without ".00" (149 ₪); anything else keeps agorot (149.50 ₪). */
export function formatPrice(agorot: number): string {
  return (agorot % 100 === 0 ? ILS_WHOLE : ILS).format(agorot / 100);
}

/** Shekel input ("149", "149.9", "149,90") to agorot. Null for anything else, including negatives. */
export function parseShekelsToAgorot(input: string): number | null {
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!m) return null;
  const agorot = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(agorot) && agorot <= 2_147_483_647 ? agorot : null; // price_agorot is a Postgres integer
}

/** The audience line is the hook on the course notice (decisions.md #29). Counted in UTF-16 units, as the form's native
 * maxlength counts, so form and server agree; Postgres char_length (code points) is never larger, so the database cap holds too. */
export const AUDIENCE_MAX = 60;

export const SUMMARY_LENGTH = 160;

/** Kobi's own article summary: a link-preview line, so short. Counted in UTF-16 units like AUDIENCE_MAX. */
export const SUMMARY_MAX = 200;

/** Public address of an article cover. The bucket is public (decisions.md #30); null without Supabase. */
export function coverUrl(path: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  return base ? `${base}/storage/v1/object/public/article-images/${path}` : null;
}

const DATE = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jerusalem" });

/** "13 בדצמבר 2026", in Israel time whatever the server's zone. */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}

/** The article's own summary, else the start of the body cut at a word boundary. */
export function articleSummary(summary: string, body: string): string {
  const own = summary.trim();
  if (own) return own;
  const text = body.replace(/\s+/g, " ").trim();
  if (text.length <= SUMMARY_LENGTH) return text;
  const cut = text.slice(0, SUMMARY_LENGTH + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : text.slice(0, SUMMARY_LENGTH)).trimEnd()}…`;
}

/** Plain text to paragraphs: split on blank lines; single line breaks stay inside a paragraph. */
export function toParagraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export type ContentStatus = "draft" | "published" | "archived";

export const STATUS_LABEL: Record<ContentStatus, string> = { draft: "טיוטה", published: "מפורסם", archived: "בארכיון" };

/** The allowed status changes for courses, lessons and articles (design §4), with the button label for each. */
export const STATUS_ACTIONS: Record<ContentStatus, { to: ContentStatus; label: string }[]> = {
  draft: [
    { to: "published", label: "פרסום" },
    { to: "archived", label: "העברה לארכיון" },
  ],
  published: [
    { to: "draft", label: "החזרה לטיוטה" },
    { to: "archived", label: "העברה לארכיון" },
  ],
  archived: [{ to: "draft", label: "שחזור כטיוטה" }],
};

export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return STATUS_ACTIONS[from].some((a) => a.to === to);
}

export function lessonCount(n: number): string {
  return n === 1 ? "שיעור אחד" : `${n} שיעורים`;
}
