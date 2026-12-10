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

export function formatPrice(agorot: number): string {
  return ILS.format(agorot / 100);
}

/** Shekel input ("149", "149.9", "149,90") to agorot. Null for anything else, including negatives. */
export function parseShekelsToAgorot(input: string): number | null {
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!m) return null;
  const agorot = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(agorot) && agorot <= 2_147_483_647 ? agorot : null; // price_agorot is a Postgres integer
}

export const SUMMARY_LENGTH = 160;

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
