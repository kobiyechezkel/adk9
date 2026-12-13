import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/lib/test-utils/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn() }));
const publicClient = vi.fn();
vi.mock("@/lib/supabase/public", () => ({ createSupabasePublicClient: () => publicClient() }));

import { getPublishedCourse, getPublishedCourses } from "./catalog";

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
