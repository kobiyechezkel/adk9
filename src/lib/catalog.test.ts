import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/lib/test-utils/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn() }));
const publicClient = vi.fn();
vi.mock("@/lib/supabase/public", () => ({ createSupabasePublicClient: () => publicClient() }));

import { getPublishedArticle, getPublishedArticles, getPublishedCourse, getPublishedCourses, getSitemapContent } from "./catalog";

let db: ReturnType<typeof fakeSupabase>;
beforeEach(() => {
  db = fakeSupabase();
  publicClient.mockReturnValue(db.client);
});

describe("getPublishedCourses", () => {
  it("is empty without Supabase", async () => {
    publicClient.mockReturnValue(null);
    expect(await getPublishedCourses()).toEqual([]);
  });

  it("flattens the lesson count", async () => {
    db.queue("courses", {
      data: [
        { id: "1", slug: "puppy", title: "גורים", audience: "גור חדש?", price_agorot: 14900, lessons: [{ count: 12 }] },
        { id: "2", slug: "leash", title: "רצועה", audience: "", price_agorot: null, lessons: [] },
      ],
    });
    expect(await getPublishedCourses()).toEqual([
      { id: "1", slug: "puppy", title: "גורים", audience: "גור חדש?", price_agorot: 14900, lessonCount: 12 },
      { id: "2", slug: "leash", title: "רצועה", audience: "", price_agorot: null, lessonCount: 0 },
    ]);
  });

  it("throws on a read error, so an outage is never cached as an empty catalog", async () => {
    db.queue("courses", { error: { message: "boom" } });
    await expect(getPublishedCourses()).rejects.toThrow("boom");
  });
});

describe("getPublishedCourse", () => {
  it("is null without Supabase or without a row", async () => {
    publicClient.mockReturnValue(null);
    expect(await getPublishedCourse("puppy")).toBeNull();
    publicClient.mockReturnValue(db.client);
    expect(await getPublishedCourse("puppy")).toBeNull();
  });

  it("throws on a read error", async () => {
    db.queue("courses", { error: { message: "boom" } });
    await expect(getPublishedCourse("puppy")).rejects.toThrow("boom");
  });
});

describe("articles", () => {
  const row = { slug: "sit", title: "ישיבה", summary: "", body: "גוף המאמר", cover_path: null, cover_alt: "", published_at: "2026-12-13T10:00:00Z" };

  it("lists without bodies, with the summary falling back to the body", async () => {
    db.queue("articles", { data: [row, { ...row, slug: "own", summary: " שלי " }] });
    const list = await getPublishedArticles();
    expect(list.map((a) => a.summary)).toEqual(["גוף המאמר", "שלי"]);
    expect(list[0]).not.toHaveProperty("body");
  });

  it("reads one with its body and summary, or null", async () => {
    db.queue("articles", { data: row }, { data: null });
    expect(await getPublishedArticle("sit")).toMatchObject({ body: "גוף המאמר", summary: "גוף המאמר" });
    expect(await getPublishedArticle("nope")).toBeNull();
  });

  it("throws on read errors", async () => {
    db.queue("articles", { error: { message: "boom" } }, { error: { message: "boom" } });
    await expect(getPublishedArticles()).rejects.toThrow("boom");
    await expect(getPublishedArticle("sit")).rejects.toThrow("boom");
  });
});

describe("getSitemapContent", () => {
  it("returns both lists, and throws if either read fails", async () => {
    db.queue("courses", { data: [{ slug: "puppy", updated_at: "t" }] }, {});
    db.queue("articles", { data: [] }, { error: { message: "boom" } });
    expect(await getSitemapContent()).toEqual({ courses: [{ slug: "puppy", updated_at: "t" }], articles: [] });
    await expect(getSitemapContent()).rejects.toThrow("boom");
  });
});
