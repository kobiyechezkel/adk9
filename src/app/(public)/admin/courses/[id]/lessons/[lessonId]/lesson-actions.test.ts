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

const { prepareLessonFile, recordLessonFile, removeLessonFile, setLessonStatus, updateLesson } = await import("./lesson-actions");

const LESSON = "11111111-1111-4111-8111-111111111111";
const OTHER = "44444444-4444-4444-8444-444444444444";
const FILE_ID = "55555555-5555-4555-8555-555555555555";
const PDF = { name: "סיכום.PDF", size: 1000 };
const PATH = `lessons/${LESSON}/66666666-6666-4666-8666-666666666666.pdf`;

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

it("refuses a non-admin everywhere before touching the database", async () => {
  getCurrentUser.mockResolvedValue(null);
  const denied = { ok: false, message: "אין הרשאה" };
  expect(await updateLesson(LESSON, { ok: false }, form({ title: "a", slug: "a" }))).toEqual(denied);
  expect(await setLessonStatus(LESSON, "published")).toEqual(denied);
  expect(await prepareLessonFile(LESSON, PDF)).toEqual(denied);
  expect(await recordLessonFile(LESSON, PATH, "a.pdf")).toEqual(denied);
  expect(await removeLessonFile(FILE_ID)).toEqual(denied);
  expect(db.calls).toEqual([]);
  expect(db.storageCalls).toEqual([]);
});

describe("updateLesson", () => {
  const V1 = "2026-12-13T13:42:06.123456+00:00";
  const V2 = "2026-12-13T13:50:00.654321+00:00";

  it("creates the text row on the first save, then saves title and slug", async () => {
    db.queue("lesson_bodies", { data: [{ updated_at: V1 }] });
    db.queue("lessons", { data: [{ id: LESSON }] });
    const r = await updateLesson(LESSON, { ok: false }, form({ title: "ישיבה", slug: "sit", body: "שורה\n\nפסקה", bodyVersion: "" }));
    expect(r).toMatchObject({ ok: true, values: { bodyVersion: V1 } });
    expect(db.writes("lesson_bodies", "insert")).toEqual([{ lesson_id: LESSON, body: "שורה\n\nפסקה" }]);
    expect(db.writes("lessons", "update")).toEqual([{ title: "ישיבה", slug: "sit" }]);
    expect(updateTag).toHaveBeenCalledWith("content");
  });

  it("updates the text only at the version the form was opened with, and returns the new version", async () => {
    db.queue("lesson_bodies", { data: [{ updated_at: V2 }] });
    db.queue("lessons", { data: [{ id: LESSON }] });
    const r = await updateLesson(LESSON, { ok: false }, form({ title: "ישיבה", slug: "sit", body: "חדש", bodyVersion: V1 }));
    expect(r).toMatchObject({ ok: true, values: { bodyVersion: V2 } });
    expect(db.calls.find((c) => c.table === "lesson_bodies")?.ops).toContainEqual(["eq", ["updated_at", V1]]);
  });

  it.each([
    ["an older version", { data: [] }, V1],
    ["a text row another save just created", { error: { code: "23505", message: "duplicate key" } }, ""],
  ])("stops before writing anything when it meets %s", async (_, result, bodyVersion) => {
    db.queue("lesson_bodies", result);
    const r = await updateLesson(LESSON, { ok: false }, form({ title: "ישיבה", slug: "sit", body: "ישן", bodyVersion }));
    expect(r).toEqual({ ok: false, message: expect.stringContaining("השתנה מאז שהדף נטען"), values: { title: "ישיבה", slug: "sit", body: "ישן", bodyVersion } });
    expect(db.writes("lessons", "update")).toEqual([]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("maps a slug taken in the course, says the text did save, and carries the new text version", async () => {
    db.queue("lesson_bodies", { data: [{ updated_at: V2 }] });
    db.queue("lessons", { error: { message: 'violates unique constraint "lessons_course_id_slug_key"' } });
    const r = await updateLesson(LESSON, { ok: false }, form({ title: "ישיבה", slug: "sit", body: "טקסט", bodyVersion: V1 }));
    expect(r).toEqual({
      ok: false,
      fieldErrors: { slug: expect.any(String) },
      message: expect.stringContaining("טקסט השיעור נשמר"),
      values: { title: "ישיבה", slug: "sit", body: "טקסט", bodyVersion: V2 },
    });
    expect(refresh).toHaveBeenCalled();
  });
});

it("setLessonStatus refuses when the status changed meanwhile", async () => {
  db.queue("lessons", { data: { status: "draft" } }, { data: [] });
  expect(await setLessonStatus(LESSON, "published")).toEqual({ ok: false, message: expect.stringContaining("השתנה") });
  expect(updateTag).not.toHaveBeenCalled();
});

it("setLessonStatus rejects restoring straight to published", async () => {
  db.queue("lessons", { data: { status: "archived" } });
  expect((await setLessonStatus(LESSON, "published")).ok).toBe(false);
  expect(db.writes("lessons", "update")).toEqual([]);
});

describe("prepareLessonFile", () => {
  it("refuses a third file", async () => {
    db.queue("lesson_files", { count: 2 });
    expect(await prepareLessonFile(LESSON, PDF)).toEqual({ ok: false, message: expect.stringContaining("עד 2") });
    expect(db.storageCalls).toEqual([]);
  });

  it("refuses a file type outside the rule", async () => {
    expect((await prepareLessonFile(LESSON, { name: "a.docx", size: 10 })).ok).toBe(false);
  });

  it("signs a path under the lesson, with the type from the extension", async () => {
    db.queue("lesson_files", { count: 1 });
    db.storage.createSignedUploadUrl = { data: { token: "tok" } };
    const r = await prepareLessonFile(LESSON, PDF);
    expect(r).toEqual({ ok: true, path: expect.stringMatching(new RegExp(`^lessons/${LESSON}/[0-9a-f-]{36}\\.pdf$`)), token: "tok", contentType: "application/pdf" });
  });
});

describe("recordLessonFile", () => {
  it.each([
    ["another lesson's path", `lessons/${OTHER}/66666666-6666-4666-8666-666666666666.pdf`],
    ["a path outside lessons/", `articles/${LESSON}/x.pdf`],
    ["a traversal", `lessons/${LESSON}/../${OTHER}/66666666-6666-4666-8666-666666666666.pdf`],
  ])("rejects %s", async (_, path) => {
    expect(await recordLessonFile(LESSON, path, "a.pdf")).toEqual({ ok: false, message: "הקובץ לא נמצא" });
    expect(db.calls).toEqual([]);
  });

  it("records size and type as Storage reports them", async () => {
    db.queue("lesson_files", { data: null }, { count: 0 }, { data: { id: FILE_ID } }, { data: [{ id: FILE_ID }] });
    db.storage.info = { data: { size: 1234, contentType: "application/pdf" } };
    expect(await recordLessonFile(LESSON, PATH, "סיכום.pdf")).toEqual({ ok: true });
    expect(db.writes("lesson_files", "insert")).toEqual([
      { lesson_id: LESSON, storage_path: PATH, file_name: "סיכום.pdf", mime_type: "application/pdf", size_bytes: 1234, sort_order: 1 },
    ]);
  });

  it("treats a repeated call for a recorded path as done, without touching Storage", async () => {
    db.queue("lesson_files", { data: { id: FILE_ID } });
    expect(await recordLessonFile(LESSON, PATH, "a.pdf")).toEqual({ ok: true });
    expect(db.storageCalls).toEqual([]);
    expect(db.writes("lesson_files", "insert")).toEqual([]);
  });

  it("backs out the later of two uploads that finished together", async () => {
    db.queue("lesson_files", { data: null }, { count: 1 }, { data: { id: FILE_ID } }, { data: [{ id: LESSON }, { id: OTHER }] }, {});
    db.storage.info = { data: { size: 1234, contentType: "application/pdf" } };
    expect(await recordLessonFile(LESSON, PATH, "a.pdf")).toEqual({ ok: false, message: expect.stringContaining("עד 2") });
    expect(db.writes("lesson_files", "delete")).toHaveLength(1);
    expect(db.storageCalls.at(-1)).toEqual(["remove", [[PATH]]]);
  });

  it("refuses when the cap was reached meanwhile, and leaves the object (a replay may have recorded it)", async () => {
    db.queue("lesson_files", { data: null }, { count: 2 });
    expect((await recordLessonFile(LESSON, PATH, "a.pdf")).ok).toBe(false);
    expect(db.storageCalls).toEqual([]);
  });

  it("keeps the object when backing out its row fails", async () => {
    db.queue("lesson_files", { data: null }, { count: 1 }, { data: { id: FILE_ID } }, { data: [{ id: LESSON }, { id: OTHER }] }, { error: { message: "down" } });
    db.storage.info = { data: { size: 1234, contentType: "application/pdf" } };
    expect((await recordLessonFile(LESSON, PATH, "a.pdf")).ok).toBe(false);
    expect(db.storageCalls.map(([m]) => m)).toEqual(["info"]);
  });
});

describe("removeLessonFile", () => {
  it("removes the row, then the object", async () => {
    db.queue("lesson_files", { data: { storage_path: PATH } }, {});
    expect(await removeLessonFile(FILE_ID)).toEqual({ ok: true });
    expect(db.calls.at(-1)?.ops.map(([op]) => op)).toEqual(["delete", "eq"]);
    expect(db.storageCalls).toEqual([["remove", [[PATH]]]]);
  });

  it("keeps the object, and the file listed, when the row can't be removed", async () => {
    db.queue("lesson_files", { data: { storage_path: PATH } }, { error: { message: "down" } });
    expect((await removeLessonFile(FILE_ID)).ok).toBe(false);
    expect(db.storageCalls).toEqual([]);
  });

  it("still reports success when only the object removal fails (an unlisted leftover)", async () => {
    db.queue("lesson_files", { data: { storage_path: PATH } }, {});
    db.storage.remove = { error: { message: "down" } };
    expect(await removeLessonFile(FILE_ID)).toEqual({ ok: true });
  });
});
