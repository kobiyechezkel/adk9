import { afterEach, describe, expect, it, vi } from "vitest";
import { articleSummary, canTransition, coverUrl, formatDate, formatPrice, isValidSlug, parseShekelsToAgorot, SUMMARY_LENGTH, toParagraphs } from "./content";

describe("isValidSlug", () => {
  it("accepts lowercase Latin, digits and single hyphens", () => {
    expect(isValidSlug("puppy-training")).toBe(true);
    expect(isValidSlug("lesson-1")).toBe(true);
  });

  it("rejects Hebrew, capitals, spaces and stray hyphens", () => {
    for (const s of ["גורים", "Puppy", "puppy training", "-puppy", "puppy-", "puppy--training", ""]) {
      expect(isValidSlug(s)).toBe(false);
    }
  });
});

describe("formatPrice", () => {
  it("formats agorot as shekels", () => {
    expect(formatPrice(14900)).toContain("149");
    expect(formatPrice(14900)).not.toContain(".");
    expect(formatPrice(14900)).toContain("₪");
    expect(formatPrice(14950)).toContain("149.5");
  });
});

describe("parseShekelsToAgorot", () => {
  it("parses whole shekels and up to two decimals with . or ,", () => {
    expect(parseShekelsToAgorot("149")).toBe(14900);
    expect(parseShekelsToAgorot(" 149.9 ")).toBe(14990);
    expect(parseShekelsToAgorot("149,90")).toBe(14990);
    expect(parseShekelsToAgorot("0")).toBe(0);
    expect(parseShekelsToAgorot("1")).toBe(100);
  });

  it("rejects each invalid form", () => {
    for (const s of ["", "-5", "1.234", "1.", ".5", "₪149", "149 ₪", "1,000", "abc", "1e3", "99999999999"]) {
      expect(parseShekelsToAgorot(s)).toBeNull();
    }
  });
});

describe("articleSummary", () => {
  it("uses the written summary when there is one", () => {
    expect(articleSummary("  סיכום קצר  ", "גוף ארוך")).toBe("סיכום קצר");
  });

  it("returns an empty string for an empty body and no summary", () => {
    expect(articleSummary("", "")).toBe("");
  });

  it("returns a short body whole, with whitespace collapsed", () => {
    expect(articleSummary("", "כלב טוב.\n\nמאוד טוב.")).toBe("כלב טוב. מאוד טוב.");
  });

  it("cuts a long Hebrew body at a word boundary", () => {
    const body = "מילה ".repeat(60);
    const s = articleSummary("", body);
    expect(s.endsWith("…")).toBe(true);
    expect(s.length).toBeLessThanOrEqual(SUMMARY_LENGTH + 1);
    expect(s.slice(0, -1).endsWith("מילה")).toBe(true);
  });
});

describe("toParagraphs", () => {
  it("splits on blank lines and keeps single line breaks", () => {
    expect(toParagraphs("שורה א\nשורה ב\n\n\nפסקה שנייה\r\n\r\nשלישית")).toEqual([
      "שורה א\nשורה ב",
      "פסקה שנייה",
      "שלישית",
    ]);
  });

  it("returns no paragraphs for an empty body", () => {
    expect(toParagraphs("  \n\n ")).toEqual([]);
  });
});

describe("canTransition", () => {
  it("follows the design §4 table", () => {
    expect(canTransition("draft", "published")).toBe(true);
    expect(canTransition("published", "draft")).toBe(true);
    expect(canTransition("published", "archived")).toBe(true);
    expect(canTransition("archived", "draft")).toBe(true);
    expect(canTransition("archived", "published")).toBe(false);
    expect(canTransition("draft", "draft")).toBe(false);
  });
});

describe("formatDate", () => {
  it("uses Israel time: 23:30 UTC is already the next day", () => {
    expect(formatDate("2026-12-13T23:30:00Z")).toBe("14 בדצמבר 2026");
  });
});

describe("coverUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds the public bucket address, or null without Supabase", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co/");
    expect(coverUrl("articles/a/b.jpg")).toBe("https://x.supabase.co/storage/v1/object/public/article-images/articles/a/b.jpg");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(coverUrl("articles/a/b.jpg")).toBeNull();
  });
});
