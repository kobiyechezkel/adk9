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
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect }));

const { createArticle, prepareCoverUpload, setArticleStatus, updateArticle } = await import("./actions");

const ID = "11111111-1111-4111-8111-111111111111";
const OLD = `articles/${ID}/22222222-2222-4222-8222-222222222222.jpg`;
const NEW = `articles/${ID}/33333333-3333-4333-8333-333333333333.webp`;

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}
const base = { title: "איך מלמדים ישיבה", slug: "teach-sit", summary: "", body: "פסקה\n\nעוד", cover_path: "", cover_alt: "" };

beforeEach(() => {
  vi.clearAllMocks();
  db = fakeSupabase();
  getCurrentUser.mockResolvedValue({ id: "u", role: "admin" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("refuses a non-admin everywhere before touching the database", async () => {
  getCurrentUser.mockResolvedValue({ id: "u", role: "student" });
  const denied = { ok: false, message: "אין הרשאה" };
  expect(await createArticle({ ok: false }, form(base))).toEqual(denied);
  expect(await updateArticle(ID, { ok: false }, form(base))).toEqual(denied);
  expect(await setArticleStatus(ID, "published")).toEqual(denied);
  expect(await prepareCoverUpload(ID, { name: "a.jpg", size: 10 })).toEqual(denied);
  expect(db.calls).toEqual([]);
  expect(db.storageCalls).toEqual([]);
});

describe("createArticle", () => {
  it("creates a draft and opens its editor", async () => {
    db.queue("articles", { data: { id: ID } });
    await expect(createArticle({ ok: false }, form({ title: "חדש", slug: "New-One" }))).rejects.toThrow(`redirect:/admin/articles/${ID}`);
    expect(db.writes("articles", "insert")).toEqual([{ title: "חדש", slug: "new-one" }]);
    expect(updateTag).toHaveBeenCalledWith("content");
  });

  it("maps a taken slug to the slug field and keeps the input", async () => {
    db.queue("articles", { error: { message: 'duplicate key value violates unique constraint "articles_slug_key"' } });
    const r = await createArticle({ ok: false }, form({ title: "חדש", slug: "taken" }));
    expect(r).toMatchObject({ ok: false, fieldErrors: { slug: expect.any(String) }, values: { title: "חדש", slug: "taken" } });
  });
});

describe("updateArticle", () => {
  const ops = (i: number) => db.calls.filter((c) => c.table === "articles")[i].ops;

  it("saves the row with the body as typed, conditional on the loaded cover", async () => {
    db.queue("articles", { data: [{ id: ID }] });
    const r = await updateArticle(ID, { ok: false }, form({ ...base, body: "  שורה\n\nפסקה  " }));
    expect(r).toMatchObject({ ok: true });
    expect(db.writes("articles", "update")).toEqual([
      { title: base.title, slug: base.slug, summary: "", body: "  שורה\n\nפסקה  ", cover_path: null, cover_alt: "" },
    ]);
    expect(ops(0)).toContainEqual(["is", ["cover_path", null]]);
    expect(ops(0)).not.toContainEqual(["neq", ["status", "published"]]);
    expect(refresh).toHaveBeenCalled();
  });

  it("rejects a cover without alt text before touching the database", async () => {
    const r = await updateArticle(ID, { ok: false }, form({ ...base, cover_path: NEW }));
    expect(r).toMatchObject({ ok: false, fieldErrors: { cover_alt: expect.any(String) } });
    expect(db.calls).toEqual([]);
  });

  it("writes an empty body only where the article is not published", async () => {
    db.queue("articles", { data: [{ id: ID }] });
    expect(await updateArticle(ID, { ok: false }, form({ ...base, body: " \u00a0\n " }))).toMatchObject({ ok: true });
    expect(ops(0)).toContainEqual(["neq", ["status", "published"]]);
  });

  it("refuses to empty the body of a published article", async () => {
    db.queue("articles", { data: [] }, { data: { status: "published", cover_path: null } });
    const r = await updateArticle(ID, { ok: false }, form({ ...base, body: " \n " }));
    expect(r).toMatchObject({ ok: false, fieldErrors: { body: expect.any(String) } });
  });

  it("counts a submitted line break once, as the textarea does", async () => {
    db.queue("articles", { data: [{ id: ID }] });
    const summary = "א".repeat(99) + "\r\n" + "ב".repeat(100);
    expect(await updateArticle(ID, { ok: false }, form({ ...base, summary }))).toMatchObject({ ok: true });
  });

  it("rejects a summary over the limit", async () => {
    const r = await updateArticle(ID, { ok: false }, form({ ...base, summary: "א".repeat(201) }));
    expect(r).toMatchObject({ ok: false, fieldErrors: { summary: expect.any(String) } });
  });

  it("rejects a cover path this article's upload could not have made", async () => {
    for (const path of [`articles/44444444-4444-4444-8444-444444444444/22222222-2222-4222-8222-222222222222.jpg`, `${OLD}.svg`, "../x.jpg"]) {
      const r = await updateArticle(ID, { ok: false }, form({ ...base, cover_path: path, cover_alt: "כלב" }));
      expect(r).toMatchObject({ ok: false, values: { cover_path: "" } });
    }
    expect(db.calls).toEqual([]);
  });

  it("replaces the cover: checks the new object, writes on the loaded cover, then removes it", async () => {
    db.queue("articles", { data: [{ id: ID }] });
    db.storage.info = { data: { size: 1234 } };
    const r = await updateArticle(ID, { ok: false }, form({ ...base, cover_loaded: OLD, cover_path: NEW, cover_alt: "כלב יושב" }));
    expect(r).toMatchObject({ ok: true });
    expect(ops(0)).toContainEqual(["eq", ["cover_path", OLD]]);
    expect(db.storageCalls).toEqual([
      ["info", [NEW]],
      ["remove", [[OLD]]],
    ]);
  });

  it("refuses a new cover that is not in Storage, keeping the loaded one", async () => {
    db.storage.info = { error: { message: "not found" } };
    const r = await updateArticle(ID, { ok: false }, form({ ...base, cover_loaded: OLD, cover_path: NEW, cover_alt: "כלב" }));
    expect(r).toMatchObject({ ok: false, values: { cover_path: OLD } });
    expect(db.writes("articles", "update")).toEqual([]);
  });

  it("a tab that loaded an older cover gets STALE and removes nothing, even if that cover still exists", async () => {
    // Another save already replaced OLD with something else and is about to remove OLD.
    db.queue("articles", { data: [] }, { data: { status: "draft", cover_path: NEW } });
    db.storage.info = { data: { size: 1 } };
    const r = await updateArticle(ID, { ok: false }, form({ ...base, cover_loaded: OLD, cover_path: OLD, cover_alt: "כלב" }));
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining("השתנה") });
    expect(ops(0)).toContainEqual(["eq", ["cover_path", OLD]]);
    expect(db.storageCalls).toEqual([]);
  });

  it("removes the cover: clears path and alt, then the loaded object", async () => {
    db.queue("articles", { data: [{ id: ID }] });
    const r = await updateArticle(ID, { ok: false }, form({ ...base, cover_loaded: OLD, cover_alt: "ישן" }));
    expect(r).toMatchObject({ ok: true });
    expect(db.writes("articles", "update")[0]).toMatchObject({ cover_path: null, cover_alt: "" });
    expect(db.storageCalls).toEqual([["remove", [[OLD]]]]);
  });

  it("keeps an unchanged cover without checking or removing it", async () => {
    db.queue("articles", { data: [{ id: ID }] });
    expect(await updateArticle(ID, { ok: false }, form({ ...base, cover_loaded: OLD, cover_path: OLD, cover_alt: "כלב" }))).toMatchObject({ ok: true });
    expect(db.storageCalls).toEqual([]);
  });
});

describe("setArticleStatus", () => {
  it("publishes a written draft, conditional on the status read", async () => {
    db.queue("articles", { data: { status: "draft", body: "טקסט" } }, { data: [{ id: ID }] });
    expect(await setArticleStatus(ID, "published")).toEqual({ ok: true });
    expect(db.writes("articles", "update")).toEqual([{ status: "published" }]);
    expect(db.calls.filter((c) => c.table === "articles")[1].ops).toContainEqual(["filter", ["body", "match", expect.stringContaining("\\s")]]);
    expect(updateTag).toHaveBeenCalledWith("content");
  });

  it("refuses to publish an empty article", async () => {
    db.queue("articles", { data: { status: "draft", body: " \n " } });
    expect(await setArticleStatus(ID, "published")).toMatchObject({ ok: false });
    expect(db.writes("articles", "update")).toEqual([]);
  });

  it("refuses a transition outside the table", async () => {
    db.queue("articles", { data: { status: "archived", body: "x" } });
    expect(await setArticleStatus(ID, "published")).toMatchObject({ ok: false });
    expect(db.writes("articles", "update")).toEqual([]);
  });
});

describe("prepareCoverUpload", () => {
  it("signs a path under the article for a valid image", async () => {
    db.storage.createSignedUploadUrl = { data: { token: "tok" } };
    const r = await prepareCoverUpload(ID, { name: "Dog.PNG", size: 1000 });
    expect(r).toMatchObject({ ok: true, token: "tok", contentType: "image/png" });
    expect(r.ok && r.path).toMatch(new RegExp(`^articles/${ID}/[0-9a-f-]{36}\\.png$`));
  });

  it("rejects a non-image or an oversized one before signing", async () => {
    expect(await prepareCoverUpload(ID, { name: "a.gif", size: 10 })).toMatchObject({ ok: false });
    expect(await prepareCoverUpload(ID, { name: "a.jpg", size: 6 * 1024 ** 2 })).toMatchObject({ ok: false });
    expect(db.storageCalls).toEqual([]);
  });
});
