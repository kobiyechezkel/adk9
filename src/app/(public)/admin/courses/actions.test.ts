// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/lib/test-utils/fake-supabase";

vi.mock("server-only", () => ({}));

let db = fakeSupabase();
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => db.client }));

const getCurrentUser = vi.fn();
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));

const updateTag = vi.fn();
const refresh = vi.fn();
vi.mock("next/cache", () => ({ updateTag, refresh }));

const redirect = vi.fn((url: string) => {
  throw new Error(`redirect ${url}`);
});
vi.mock("next/navigation", () => ({ redirect }));

const { createCourse, createLesson, moveCourse, setCourseStatus, updateCourse } = await import("./actions");

const COURSE = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const EMPTY = { ok: false };

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

beforeEach(() => {
  vi.clearAllMocks();
  db = fakeSupabase();
  getCurrentUser.mockResolvedValue({ id: "u", role: "admin" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("admin check", () => {
  it("refuses a student before touching the database", async () => {
    getCurrentUser.mockResolvedValue({ id: "u", role: "student" });
    expect(await createCourse(EMPTY, form({ title: "קורס", slug: "a" }))).toEqual({ ok: false, message: "אין הרשאה" });
    expect(await setCourseStatus(COURSE, "published")).toEqual({ ok: false, message: "אין הרשאה" });
    expect(await moveCourse(COURSE, "up")).toEqual({ ok: false, message: "אין הרשאה" });
    expect(db.calls).toEqual([]);
  });
});

describe("createCourse", () => {
  it("validates title and slug on the server", async () => {
    const r = await createCourse(EMPTY, form({ title: " ", slug: "קורס גורים" }));
    expect(r.fieldErrors).toEqual({ title: expect.any(String), slug: expect.any(String) });
    expect(db.calls).toEqual([]);
  });

  it("maps a taken slug to a field error and keeps the input", async () => {
    db.queue("courses", { data: { sort_order: 3 } }, { error: { message: 'duplicate key value violates unique constraint "courses_slug_key"' } });
    const r = await createCourse(EMPTY, form({ title: "גורים", slug: "puppy" }));
    expect(r).toEqual({ ok: false, fieldErrors: { slug: expect.stringContaining("בשימוש") }, values: { title: "גורים", slug: "puppy" } });
  });

  it("inserts a draft after the last course and opens its editor", async () => {
    db.queue("courses", { data: { sort_order: 3 } }, { data: { id: COURSE } });
    await expect(createCourse(EMPTY, form({ title: "גורים", slug: "Puppy" }))).rejects.toThrow(`redirect /admin/courses/${COURSE}`);
    expect(db.writes("courses", "insert")).toEqual([{ title: "גורים", slug: "puppy", sort_order: 4 }]);
  });
});

describe("updateCourse", () => {
  it("rejects a malformed price", async () => {
    const r = await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", price: "149.999" }));
    expect(r.fieldErrors).toEqual({ price: expect.any(String) });
    expect(db.calls).toEqual([]);
  });

  it("saves the price in agorot and expires the catalog cache", async () => {
    db.queue("courses", { data: [{ id: COURSE }] });
    const r = await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", price: "149,90", description: "", audience: "" }));
    expect(r.ok).toBe(true);
    expect(db.writes("courses", "update")).toEqual([{ title: "גורים", slug: "puppy", description: "", audience: "", price_agorot: 14990 }]);
    expect(updateTag).toHaveBeenCalledWith("content");
  });

  it("maps a bad slug format from the database", async () => {
    db.queue("courses", { error: { message: 'violates check constraint "courses_slug_format"' } });
    const r = await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy" }));
    expect(r.fieldErrors).toEqual({ slug: expect.any(String) });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("rejects an audience line over 60 characters without writing", async () => {
    const r = await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", audience: "א".repeat(61) }));
    expect(r.fieldErrors).toEqual({ audience: expect.stringContaining("60") });
    expect(db.writes("courses", "update")).toEqual([]);
  });

  it("counts the audience as the form's maxlength does (UTF-16 units), so an emoji counts twice", async () => {
    const r = await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", audience: "א".repeat(59) + "🐶" }));
    expect(r.fieldErrors).toEqual({ audience: expect.stringContaining("61") });
  });

  it("accepts an audience line of exactly 60 characters", async () => {
    db.queue("courses", { data: [{ id: COURSE }] });
    const r = await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", audience: "א".repeat(60) }));
    expect(r.ok).toBe(true);
  });

  it("maps the database audience rules (published needs one, at most 60)", async () => {
    db.queue(
      "courses",
      { error: { message: 'violates check constraint "courses_published_needs_audience"' } },
      { error: { message: 'violates check constraint "courses_audience_length"' } },
    );
    expect((await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", audience: "" }))).fieldErrors).toEqual({ audience: expect.any(String) });
    expect((await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", audience: "x" }))).fieldErrors).toEqual({ audience: expect.any(String) });
  });

  it("maps clearing the price of a published course", async () => {
    db.queue("courses", { error: { message: 'violates check constraint "courses_published_needs_price"' } });
    const r = await updateCourse(COURSE, EMPTY, form({ title: "גורים", slug: "puppy", price: "" }));
    expect(r.fieldErrors).toEqual({ price: expect.any(String) });
  });
});

describe("setCourseStatus", () => {
  it("rejects a transition outside the table without writing", async () => {
    db.queue("courses", { data: { status: "archived", audience: "" } });
    expect((await setCourseStatus(COURSE, "published")).ok).toBe(false);
    expect(db.writes("courses", "update")).toEqual([]);
  });

  it("explains a publish without a price", async () => {
    db.queue("courses", { data: { status: "draft", audience: "גור חדש?" } }, { error: { message: 'violates check constraint "courses_published_needs_price"' } });
    expect(await setCourseStatus(COURSE, "published")).toEqual({ ok: false, message: expect.stringContaining("מחיר") });
  });

  it("refuses to publish without an audience line, without writing", async () => {
    db.queue("courses", { data: { status: "draft", audience: "  " } });
    expect(await setCourseStatus(COURSE, "published")).toEqual({ ok: false, message: expect.stringContaining("למי הקורס מתאים") });
    expect(db.writes("courses", "update")).toEqual([]);
  });

  it("explains the database audience rule if it fires first (a save meanwhile)", async () => {
    db.queue("courses", { data: { status: "draft", audience: "גור חדש?" } }, { error: { message: 'violates check constraint "courses_published_needs_audience"' } });
    expect(await setCourseStatus(COURSE, "published")).toEqual({ ok: false, message: expect.stringContaining("למי הקורס מתאים") });
  });

  it("publishes and expires the catalog cache", async () => {
    db.queue("courses", { data: { status: "draft", audience: "גור חדש?" } }, { data: [{ id: COURSE }] });
    expect(await setCourseStatus(COURSE, "published")).toEqual({ ok: true });
    expect(db.writes("courses", "update")).toEqual([{ status: "published" }]);
    expect(updateTag).toHaveBeenCalledWith("content");
  });
});

describe("setCourseStatus, changed meanwhile", () => {
  it("writes only if the status is still the one it read, and says so when it is not", async () => {
    db.queue("courses", { data: { status: "draft", audience: "" } }, { data: [] });
    expect(await setCourseStatus(COURSE, "archived")).toEqual({ ok: false, message: expect.stringContaining("השתנה") });
    expect(db.calls.at(-1)?.ops).toContainEqual(["eq", ["status", "draft"]]);
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("moveCourse", () => {
  const rows = [
    { id: COURSE, sort_order: 1 },
    { id: OTHER, sort_order: 2 },
  ];

  it("is a no-op at the edge", async () => {
    db.queue("courses", { data: rows });
    expect(await moveCourse(COURSE, "up")).toEqual({ ok: true });
    expect(db.writes("courses", "update")).toEqual([]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("swaps sort_order with the neighbour", async () => {
    db.queue("courses", { data: rows });
    expect(await moveCourse(COURSE, "down")).toEqual({ ok: true });
    expect(db.writes("courses", "update")).toEqual([{ sort_order: 2 }, { sort_order: 1 }]);
    expect(updateTag).toHaveBeenCalledWith("content");
  });

  it("renumbers tied rows in display order, so the swap keeps every other row in place", async () => {
    const THIRD = "44444444-4444-4444-8444-444444444444";
    db.queue("courses", { data: [{ id: OTHER, sort_order: 1 }, { id: COURSE, sort_order: 2 }, { id: THIRD, sort_order: 2 }] });
    await moveCourse(COURSE, "down");
    // Display A(1) B(2) C(2) -> 1,2,3 -> swap B and C: B gets 3, C gets 2.
    expect(db.writes("courses", "update")).toEqual([{ sort_order: 3 }]);
  });

  it("re-reads the list after a partial swap", async () => {
    db.queue("courses", { data: rows }, {}, { error: { message: "down" } });
    expect((await moveCourse(COURSE, "down")).ok).toBe(false);
    expect(updateTag).toHaveBeenCalledWith("content");
  });
});

describe("createLesson", () => {
  it("needs only a title and sets the address from the position", async () => {
    db.queue("lessons", { data: { sort_order: 2 } }, { data: { id: OTHER } });
    await expect(createLesson(COURSE, EMPTY, form({ title: "שיעור" }))).rejects.toThrow(`redirect /admin/courses/${COURSE}/lessons/${OTHER}`);
    expect(db.writes("lessons", "insert")).toEqual([{ course_id: COURSE, title: "שיעור", slug: "lesson-3", sort_order: 3 }]);
  });

  it("rejects an empty title without writing", async () => {
    const r = await createLesson(COURSE, EMPTY, form({ title: " " }));
    expect(r.fieldErrors).toEqual({ title: expect.any(String) });
    expect(db.calls).toEqual([]);
  });

  it("adds a suffix when lesson-<n> is already taken in the course", async () => {
    db.queue("lessons", { data: null }, { error: { message: 'violates unique constraint "lessons_course_id_slug_key"' } }, { data: { id: OTHER } });
    await expect(createLesson(COURSE, EMPTY, form({ title: "שיעור" }))).rejects.toThrow("redirect");
    const slugs = db.writes("lessons", "insert").map((w) => (w as { slug: string }).slug);
    expect(slugs[0]).toBe("lesson-1");
    expect(slugs[1]).toMatch(/^lesson-1-[0-9a-f]{4}$/);
  });
});
