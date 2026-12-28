// @vitest-environment node
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "./database.types";

/**
 * RLS integration test against the hosted Supabase project (there is no local stack).
 * Creates three throwaway users (two students, one admin), checks what each can read and write,
 * then deletes them. Skipped unless the project URL, publishable key and service-role key are set,
 * read from the environment or from .env.local.
 */
try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local: rely on the real environment
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const enabled = Boolean(url && publishableKey && serviceKey);

const PERMISSION_DENIED = "42501";
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

type Who = "a" | "b" | "admin";
type Client = SupabaseClient<Database>;

describe.skipIf(!enabled)("RLS: profiles and entitlements", () => {
  const run = randomUUID().slice(0, 8);
  const password = `Rls-${randomUUID()}`;
  const ids = {} as Record<Who, string>;
  const clients = {} as Record<Who, Client>;
  let service: Client;

  beforeAll(async () => {
    service = createClient<Database>(url!, serviceKey!, noSession);

    for (const who of ["a", "b", "admin"] as const) {
      const { data, error } = await service.auth.admin.createUser({
        email: `rls-test-${run}-${who}@example.com`,
        password,
        email_confirm: true,
        // Every user tries to make themselves admin through sign-up metadata. It must be ignored.
        user_metadata: { full_name: `RLS ${who}`, role: "admin" },
      });
      if (error || !data.user) throw error ?? new Error("createUser failed");
      ids[who] = data.user.id;
    }

    // The only way to become admin: the database owner or the server (service role) changes the role.
    const promoted = await service.from("profiles").update({ role: "admin" }).eq("id", ids.admin);
    if (promoted.error) throw promoted.error;

    const seeded = await service.from("entitlements").insert([
      { user_id: ids.a, kind: "trial" },
      { user_id: ids.b, kind: "purchase" },
    ]);
    if (seeded.error) throw seeded.error;

    for (const who of ["a", "b", "admin"] as const) {
      const client = createClient<Database>(url!, publishableKey!, noSession);
      const { error } = await client.auth.signInWithPassword({
        email: `rls-test-${run}-${who}@example.com`,
        password,
      });
      if (error) throw error;
      clients[who] = client;
    }
  }, 60_000);

  afterAll(async () => {
    // Deleting the auth user cascades to its profile and entitlements.
    await Promise.all(Object.values(ids).map((id) => service.auth.admin.deleteUser(id)));
  }, 60_000);

  it("ignores a role passed in sign-up metadata: new users are students", async () => {
    const { data } = await service.from("profiles").select("id, role, full_name").in("id", [ids.a, ids.b]);
    expect(data).toHaveLength(2);
    expect(data!.every((p) => p.role === "student")).toBe(true);
    expect(data!.map((p) => p.full_name).sort()).toEqual(["RLS a", "RLS b"]);
  });

  it("a student sees only their own profile and entitlements", async () => {
    const profiles = await clients.a.from("profiles").select("id");
    expect(profiles.error).toBeNull();
    expect(profiles.data).toEqual([{ id: ids.a }]);

    const entitlements = await clients.a.from("entitlements").select("user_id, kind");
    expect(entitlements.error).toBeNull();
    expect(entitlements.data).toEqual([{ user_id: ids.a, kind: "trial" }]);

    const other = await clients.a.from("profiles").select("id").eq("id", ids.b);
    expect(other.data).toEqual([]);
    const otherEntitlements = await clients.a.from("entitlements").select("id").eq("user_id", ids.b);
    expect(otherEntitlements.data).toEqual([]);
  });

  it("a student cannot change their own role", async () => {
    const { error } = await clients.a.from("profiles").update({ role: "admin" }).eq("id", ids.a);
    expect(error?.code).toBe(PERMISSION_DENIED);
    const { data } = await service.from("profiles").select("role").eq("id", ids.a).single();
    expect(data?.role).toBe("student");
  });

  it("a student can change their own name but not someone else's", async () => {
    const own = await clients.a.from("profiles").update({ full_name: "Renamed" }).eq("id", ids.a).select("full_name");
    expect(own.error).toBeNull();
    expect(own.data).toEqual([{ full_name: "Renamed" }]);

    const theirs = await clients.a.from("profiles").update({ full_name: "Hacked" }).eq("id", ids.b).select("full_name");
    expect(theirs.data ?? []).toEqual([]);
    const { data } = await service.from("profiles").select("full_name").eq("id", ids.b).single();
    expect(data?.full_name).toBe("RLS b");
  });

  it("a student cannot insert or delete profiles", async () => {
    const insert = await clients.a.from("profiles").insert({ id: randomUUID() });
    expect(insert.error?.code).toBe(PERMISSION_DENIED);
    const del = await clients.a.from("profiles").delete().eq("id", ids.a);
    expect(del.error?.code).toBe(PERMISSION_DENIED);
  });

  it("a student cannot write entitlements", async () => {
    const insert = await clients.a.from("entitlements").insert({ user_id: ids.a, kind: "purchase" });
    expect(insert.error?.code).toBe(PERMISSION_DENIED);
    const update = await clients.a.from("entitlements").update({ kind: "subscription" }).eq("user_id", ids.a);
    expect(update.error?.code).toBe(PERMISSION_DENIED);
    const del = await clients.a.from("entitlements").delete().eq("user_id", ids.a);
    expect(del.error?.code).toBe(PERMISSION_DENIED);
  });

  it("the other student is isolated in the same way", async () => {
    const profiles = await clients.b.from("profiles").select("id");
    expect(profiles.data).toEqual([{ id: ids.b }]);
    const entitlements = await clients.b.from("entitlements").select("kind");
    expect(entitlements.data).toEqual([{ kind: "purchase" }]);
  });

  it("an admin sees every profile and entitlement", async () => {
    const all = Object.values(ids);
    const profiles = await clients.admin.from("profiles").select("id, role").in("id", all);
    expect(profiles.error).toBeNull();
    expect(profiles.data).toHaveLength(3);

    const entitlements = await clients.admin.from("entitlements").select("user_id").in("user_id", all);
    expect(entitlements.data).toHaveLength(2);
  });

  it("an admin still cannot change roles through the API", async () => {
    const { error } = await clients.admin.from("profiles").update({ role: "student" }).eq("id", ids.admin);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("a guest (no session) cannot read either table", async () => {
    const guest = createClient<Database>(url!, publishableKey!, noSession);
    const profiles = await guest.from("profiles").select("id");
    expect(profiles.error?.code).toBe(PERMISSION_DENIED);
    const entitlements = await guest.from("entitlements").select("id");
    expect(entitlements.error?.code).toBe(PERMISSION_DENIED);
  });

  it("is_admin() is not callable as an API function", async () => {
    const { error } = await (clients.a as unknown as SupabaseClient).rpc("is_admin");
    expect(error).not.toBeNull();
  });
});

/**
 * Catalog vs private content (docs/designs/sprint-4-content.md §1-§3, item 4).
 * Rows are created and removed through the service role. The published test course exists only
 * for the length of this run; no public page reads the catalog yet, so nothing caches it.
 */
// Many sequential calls to the hosted project per test; 5 s is too short when files run in parallel.
describe.skipIf(!enabled)("RLS: catalog and private content", { timeout: 30_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const password = `Cat-${randomUUID()}`;
  const ids = {} as Record<Who, string>;
  const clients = {} as Record<Who, Client>;
  let guest: Client;
  let service: Client;
  const course = {} as Record<"published" | "draft" | "archived", string>;
  const lesson = {} as Record<"published" | "draftInPublished" | "publishedInDraft", string>;
  const article = {} as Record<"published" | "draft", string>;
  const lessonFilePath = `lessons/rls-${run}/notes.pdf`;
  const coverPath = `articles/rls-${run}/cover.png`;
  const pendingVideo = randomUUID();
  const readyVideo = randomUUID();
  const extraArticles: string[] = [];
  const extraCourses: string[] = [];
  const uploaded: string[] = [];

  async function insertOne(table: "courses" | "lessons" | "articles", row: Record<string, unknown>): Promise<string> {
    const { data, error } = await service.from(table).insert(row as never).select("id").single();
    if (error) throw error;
    return (data as unknown as { id: string }).id;
  }

  beforeAll(async () => {
    service = createClient<Database>(url!, serviceKey!, noSession);
    guest = createClient<Database>(url!, publishableKey!, noSession);

    for (const who of ["a", "b", "admin"] as const) {
      const { data, error } = await service.auth.admin.createUser({
        email: `rls-catalog-${run}-${who}@example.com`,
        password,
        email_confirm: true,
      });
      if (error || !data.user) throw error ?? new Error("createUser failed");
      ids[who] = data.user.id;
    }
    const promoted = await service.from("profiles").update({ role: "admin" }).eq("id", ids.admin);
    if (promoted.error) throw promoted.error;

    course.published = await insertOne("courses", {
      slug: `rls-cat-${run}-pub`, title: "RLS catalog test", status: "published", price_agorot: 100, audience: "RLS test",
    });
    course.draft = await insertOne("courses", { slug: `rls-cat-${run}-draft`, title: "RLS draft" });
    course.archived = await insertOne("courses", {
      slug: `rls-cat-${run}-arch`, title: "RLS archived", status: "archived",
    });

    lesson.published = await insertOne("lessons", {
      course_id: course.published, slug: "pub", title: "Published lesson", status: "published",
    });
    lesson.draftInPublished = await insertOne("lessons", { course_id: course.published, slug: "draft", title: "Draft lesson" });
    lesson.publishedInDraft = await insertOne("lessons", {
      course_id: course.draft, slug: "pub", title: "Published lesson, draft course", status: "published",
    });

    const privateRows = await Promise.all([
      service.from("lesson_bodies").insert({ lesson_id: lesson.published, body: "Private lesson text" }),
      service.from("lesson_files").insert({
        lesson_id: lesson.published, storage_path: lessonFilePath, file_name: "notes.pdf",
        mime_type: "application/pdf", size_bytes: 5,
      }),
      service.from("lesson_bodies").insert([
        { lesson_id: lesson.draftInPublished, body: "Draft lesson text" },
        { lesson_id: lesson.publishedInDraft, body: "Draft course text" },
      ]),
      service.from("videos").insert({ id: readyVideo, lesson_id: lesson.published, upload_id: `rls-cat-${run}-ready` }),
      // Student a: access to the published course (and to the draft course, which must still stay closed).
      // Student b: access to the published course that has already ended.
      service.from("entitlements").insert([
        { user_id: ids.a, kind: "purchase", course_id: course.published },
        { user_id: ids.a, kind: "purchase", course_id: course.draft },
        { user_id: ids.b, kind: "purchase", course_id: course.published, starts_at: "2025-01-01T00:00:00Z", ends_at: "2025-02-01T00:00:00Z" },
      ], { defaultToNull: false }),
    ]);
    for (const { error } of privateRows) if (error) throw error;
    // The ready video becomes the lesson's current video; the pending one stays an older attempt.
    const ready = await service.rpc("apply_video_status", {
      p_video_id: readyVideo, p_status: "ready", p_asset_id: `rls-asset-${run}`, p_playback_id: `rls-pb-${run}`,
      p_duration_s: 10, p_error: null as never,
    });
    if (ready.error) throw ready.error;
    // Inserted after the promotion: a newer pending upload would have held it back.
    const pending = await service.from("videos").insert({ id: pendingVideo, lesson_id: lesson.published, upload_id: `rls-cat-${run}` });
    if (pending.error) throw pending.error;

    article.published = await insertOne("articles", {
      slug: `rls-art-${run}-pub`, title: "RLS article", status: "published", cover_path: coverPath, cover_alt: "test",
    });
    article.draft = await insertOne("articles", { slug: `rls-art-${run}-draft`, title: "RLS draft article" });

    // storage-js takes the type from the Blob and ignores the contentType option for Blob bodies.
    const pdf = await service.storage.from("lesson-files").upload(lessonFilePath, new Blob(["%PDF-"], { type: "application/pdf" }));
    if (pdf.error) throw pdf.error;
    const png = await service.storage.from("article-images").upload(coverPath, new Blob(["png"], { type: "image/png" }));
    if (png.error) throw png.error;

    for (const who of ["a", "b", "admin"] as const) {
      const client = createClient<Database>(url!, publishableKey!, noSession);
      const { error } = await client.auth.signInWithPassword({ email: `rls-catalog-${run}-${who}@example.com`, password });
      if (error) throw error;
      clients[who] = client;
    }
  }, 90_000);

  afterAll(async () => {
    // Shared hosted project: unpublish first, so a failed cleanup never leaves a public test course.
    const errors: unknown[] = [];
    const step = async (p: PromiseLike<{ error: unknown }>) => {
      const { error } = await p;
      if (error) errors.push(error);
    };
    // Every course and article this run created, including those added inside tests.
    await step(service.from("courses").update({ status: "draft" }).in("id", [...Object.values(course), ...extraCourses]));
    await step(service.from("articles").update({ status: "draft" }).in("id", [...Object.values(article), ...extraArticles]));
    // Foreign keys are `restrict`. Users first (cascades to their entitlements), then content, children first.
    await step(service.storage.from("lesson-files").remove([lessonFilePath, ...uploaded]));
    await step(service.storage.from("article-images").remove([coverPath]));
    await Promise.all(Object.values(ids).map((id) => step(service.auth.admin.deleteUser(id))));
    const lessons = Object.values(lesson);
    await step(service.from("lesson_files").delete().in("lesson_id", lessons));
    await step(service.from("lesson_bodies").delete().in("lesson_id", lessons));
    await step(service.from("lessons").update({ current_video_id: null }).in("id", lessons));
    await step(service.from("videos").delete().in("lesson_id", lessons));
    await step(service.from("lessons").delete().in("course_id", Object.values(course)));
    await step(service.from("courses").delete().in("id", [...Object.values(course), ...extraCourses]));
    await step(service.from("articles").delete().in("id", [...Object.values(article), ...extraArticles]));
    if (errors.length) throw new Error(`catalog RLS cleanup left rows behind: ${JSON.stringify(errors)}`);
  }, 90_000);

  const readers = () => ({ guest, "student a": clients.a, "student b": clients.b });

  it("guest and both students read only the published course, lesson and article", async () => {
    for (const [who, client] of Object.entries(readers())) {
      const courses = await client.from("courses").select("id").in("id", Object.values(course));
      expect(courses.error, who).toBeNull();
      expect(courses.data, who).toEqual([{ id: course.published }]);

      const lessons = await client.from("lessons").select("id").in("id", Object.values(lesson));
      expect(lessons.error, who).toBeNull();
      expect(lessons.data, who).toEqual([{ id: lesson.published }]);

      const articles = await client.from("articles").select("id").in("id", Object.values(article));
      expect(articles.error, who).toBeNull();
      expect(articles.data, who).toEqual([{ id: article.published }]);
    }
  });

  it("guest and a student whose access ended read no lesson_bodies, lesson_files or videos", async () => {
    for (const table of ["lesson_bodies", "lesson_files", "videos"] as const) {
      const g = await guest.from(table).select("lesson_id");
      expect(g.error?.code, `guest ${table}`).toBe(PERMISSION_DENIED);
      const s = await clients.b.from(table).select("lesson_id").in("lesson_id", Object.values(lesson));
      expect(s.error, `b ${table}`).toBeNull();
      expect(s.data, `b ${table}`).toEqual([]);
    }
  });

  it("a student with access reads the published lesson's text, files and current video only", async () => {
    const bodies = await clients.a.from("lesson_bodies").select("lesson_id, body").in("lesson_id", Object.values(lesson));
    expect(bodies.error).toBeNull();
    // Not the draft lesson of the published course, not the published lesson of the draft course.
    expect(bodies.data).toEqual([{ lesson_id: lesson.published, body: "Private lesson text" }]);

    const files = await clients.a.from("lesson_files").select("file_name").in("lesson_id", Object.values(lesson));
    expect(files.data).toEqual([{ file_name: "notes.pdf" }]);

    // The ready current video, never the older pending attempt.
    const videos = await clients.a.from("videos").select("id, playback_id").in("lesson_id", Object.values(lesson));
    expect(videos.data).toEqual([{ id: readyVideo, playback_id: `rls-pb-${run}` }]);

    // /learn reads the video through the lesson's pointer: one row for the student and for the admin,
    // who also sees the older pending attempt in videos itself.
    for (const who of ["a", "admin"] as const) {
      const current = await clients[who]
        .from("lessons")
        .select("current:videos!lessons_current_video_id_fkey(playback_id)")
        .eq("id", lesson.published)
        .maybeSingle();
      expect(current.error, who).toBeNull();
      expect(current.data, who).toEqual({ current: { playback_id: `rls-pb-${run}` } });
    }
  });

  it("access follows starts_at and ends_at; a trial, a subscription or a null course_id opens no whole course", async () => {
    const rows = await service
      .from("entitlements")
      .insert([
        { user_id: ids.b, kind: "purchase", course_id: course.published, starts_at: "2099-01-01T00:00:00Z" },
        { user_id: ids.b, kind: "trial", course_id: course.published },
        { user_id: ids.b, kind: "subscription", course_id: course.published },
        { user_id: ids.b, kind: "purchase", course_id: null },
      ], { defaultToNull: false })
      .select("id");
    if (rows.error) throw rows.error;
    try {
      const closedYet = await clients.b.from("lesson_bodies").select("lesson_id").eq("lesson_id", lesson.published);
      expect(closedYet.data).toEqual([]);

      // Fixed timestamps on both sides, so the test doesn't depend on the local clock matching the database's.
      const live = await service
        .from("entitlements")
        .insert({ user_id: ids.b, kind: "purchase", course_id: course.published, starts_at: "2025-03-01T00:00:00Z", ends_at: "2099-01-01T00:00:00Z" })
        .select("id")
        .single();
      if (live.error) throw live.error;
      rows.data.push(live.data);
      const open = await clients.b.from("lesson_bodies").select("lesson_id").eq("lesson_id", lesson.published);
      expect(open.data).toEqual([{ lesson_id: lesson.published }]);

      // Revoking moves ends_at into the past; the row stays.
      const revoke = await service.from("entitlements").update({ ends_at: "2025-04-01T00:00:00Z" }).eq("id", live.data.id);
      if (revoke.error) throw revoke.error;
      const closed = await clients.b.from("lesson_bodies").select("lesson_id").eq("lesson_id", lesson.published);
      expect(closed.data).toEqual([]);
    } finally {
      await service.from("entitlements").delete().in("id", rows.data.map((r) => r.id));
    }
  });

  it("guest and students cannot insert into the catalog or private tables", async () => {
    for (const [who, client] of Object.entries(readers())) {
      const inserts = await Promise.all([
        client.from("courses").insert({ slug: `rls-hack-${run}`, title: "x" }),
        client.from("lessons").insert({ course_id: course.published, slug: "hack", title: "x" }),
        client.from("articles").insert({ slug: `rls-hack-${run}`, title: "x" }),
        client.from("lesson_bodies").insert({ lesson_id: lesson.draftInPublished, body: "x" }),
        client.from("lesson_files").insert({
          lesson_id: lesson.published, storage_path: `hack-${run}`, file_name: "x", mime_type: "x", size_bytes: 1,
        }),
      ]);
      for (const { error } of inserts) expect(error?.code, who).toBe(PERMISSION_DENIED);
    }
  });

  it("guest and students cannot update the catalog or private tables", async () => {
    const g = await guest.from("courses").update({ title: "Hacked" }).eq("id", course.published);
    expect(g.error?.code).toBe(PERMISSION_DENIED);
    for (const who of ["a", "b"] as const) {
      // Students hold the column grant (shared with admin), so RLS hides the rows: zero rows change.
      const updates = await Promise.all([
        clients[who].from("courses").update({ title: "Hacked" }).eq("id", course.published).select("id"),
        clients[who].from("lessons").update({ title: "Hacked" }).eq("id", lesson.published).select("id"),
        clients[who].from("articles").update({ title: "Hacked" }).eq("id", article.published).select("id"),
        clients[who].from("lesson_bodies").update({ body: "Hacked" }).eq("lesson_id", lesson.published).select("lesson_id"),
      ]);
      for (const { data } of updates) expect(data ?? [], who).toEqual([]);
      const del = await clients[who].from("lesson_files").delete().eq("lesson_id", lesson.published).select("id");
      expect(del.data ?? [], who).toEqual([]);
    }
    const check = await service.from("courses").select("title").eq("id", course.published).single();
    expect(check.data?.title).toBe("RLS catalog test");
    const body = await service.from("lesson_bodies").select("body").eq("lesson_id", lesson.published).single();
    expect(body.data?.body).toBe("Private lesson text");
    const files = await service.from("lesson_files").select("id").eq("lesson_id", lesson.published);
    expect(files.data).toHaveLength(1);
  });

  it("each student reads only their own entitlements", async () => {
    const a = await clients.a.from("entitlements").select("user_id").eq("course_id", course.published);
    expect(a.data).toEqual([{ user_id: ids.a }]);
    const b = await clients.b.from("entitlements").select("user_id").eq("course_id", course.published);
    expect(b.data).toEqual([{ user_id: ids.b }]);
  });

  it("admin reads every row and writes the content tables", async () => {
    const admin = clients.admin;
    expect((await admin.from("courses").select("id").in("id", Object.values(course))).data).toHaveLength(3);
    expect((await admin.from("lessons").select("id").in("id", Object.values(lesson))).data).toHaveLength(3);
    expect((await admin.from("articles").select("id").in("id", Object.values(article))).data).toHaveLength(2);
    expect((await admin.from("lesson_bodies").select("body").eq("lesson_id", lesson.published)).data).toEqual([
      { body: "Private lesson text" },
    ]);
    expect((await admin.from("lesson_files").select("id").eq("lesson_id", lesson.published)).data).toHaveLength(1);

    const course1 = await admin
      .from("courses")
      .update({ description: "תיאור", audience: "בעלי גורים", price_agorot: 14900 })
      .eq("id", course.draft)
      .select("price_agorot");
    expect(course1.error).toBeNull();
    expect(course1.data).toEqual([{ price_agorot: 14900 }]);

    const body = await admin
      .from("lesson_bodies")
      .upsert({ lesson_id: lesson.draftInPublished, body: "טקסט" })
      .select("body");
    expect(body.error).toBeNull();
    const again = await admin
      .from("lesson_bodies")
      .upsert({ lesson_id: lesson.draftInPublished, body: "טקסט מעודכן" })
      .select("body");
    expect(again.data).toEqual([{ body: "טקסט מעודכן" }]);

    const art = await admin.from("articles").insert({ slug: `rls-art-${run}-admin`, title: "Admin article" }).select("id").single();
    expect(art.error).toBeNull();
    extraArticles.push(art.data!.id);
    const upd = await admin.from("articles").update({ summary: "סיכום" }).eq("id", art.data!.id).select("summary");
    expect(upd.data).toEqual([{ summary: "סיכום" }]);
  });

  it("admin cannot delete courses, lessons or articles", async () => {
    const results = await Promise.all([
      clients.admin.from("courses").delete().eq("id", course.archived),
      clients.admin.from("lessons").delete().eq("id", lesson.draftInPublished),
      clients.admin.from("articles").delete().eq("id", article.draft),
    ]);
    for (const { error } of results) expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("publishing a course without a price fails", async () => {
    const id = await insertOne("courses", { slug: `rls-cat-${run}-noprice`, title: "No price", audience: "RLS test" });
    extraCourses.push(id);
    const { error } = await clients.admin.from("courses").update({ status: "published" }).eq("id", id);
    expect(error?.message).toContain("courses_published_needs_price");
  });

  it("publishing a course without an audience line fails, and the line is capped at 60", async () => {
    const id = await insertOne("courses", { slug: `rls-cat-${run}-noaud`, title: "No audience", price_agorot: 100 });
    extraCourses.push(id);
    const publish = await clients.admin.from("courses").update({ status: "published" }).eq("id", id);
    expect(publish.error?.message).toContain("courses_published_needs_audience");
    // Blank by JavaScript trim() standards (tab, line break, no-break space) is blank to the database too.
    await clients.admin.from("courses").update({ audience: "\t\n\u00a0" }).eq("id", id);
    const blank = await clients.admin.from("courses").update({ status: "published" }).eq("id", id);
    expect(blank.error?.message).toContain("courses_published_needs_audience");
    const long = await clients.admin.from("courses").update({ audience: "א".repeat(61) }).eq("id", id);
    expect(long.error?.message).toContain("courses_audience_length");
  });

  it("a bad slug fails on each catalog table", async () => {
    const results = await Promise.all([
      clients.admin.from("courses").insert({ slug: "Bad Slug", title: "x" }),
      clients.admin.from("lessons").insert({ course_id: course.draft, slug: "גורים", title: "x" }),
      clients.admin.from("articles").insert({ slug: "bad--slug", title: "x" }),
    ]);
    expect(results.map((r) => r.error?.message ?? "")).toEqual([
      expect.stringContaining("courses_slug_format"),
      expect.stringContaining("lessons_slug_format"),
      expect.stringContaining("articles_slug_format"),
    ]);
  });

  it("articles.published_at is set on first publish and never moves", async () => {
    const id = await insertOne("articles", {
      slug: `rls-art-${run}-pubat`, title: "x", published_at: "2000-01-01T00:00:00Z",
    });
    extraArticles.push(id);
    const read = async () => (await service.from("articles").select("published_at").eq("id", id).single()).data!.published_at;
    expect(await read()).toBeNull(); // a draft can't carry a date, even one sent by the service role

    await service.from("articles").update({ status: "published" }).eq("id", id);
    const first = await read();
    expect(first).not.toBeNull();

    await service.from("articles").update({ status: "draft" }).eq("id", id);
    await service.from("articles").update({ status: "published", published_at: "2000-01-01T00:00:00Z" }).eq("id", id);
    expect(await read()).toBe(first);
  });

  it("guest can't read a lesson file but can read an article cover", async () => {
    const file = await guest.storage.from("lesson-files").download(lessonFilePath);
    expect(file.error).not.toBeNull();
    const signed = await guest.storage.from("lesson-files").createSignedUrl(lessonFilePath, 60);
    expect(signed.error).not.toBeNull();

    const {
      data: { publicUrl },
    } = guest.storage.from("article-images").getPublicUrl(coverPath);
    const res = await fetch(publicUrl);
    expect(res.status).toBe(200);
  });

  it("a student with access can sign a lesson file's URL, one without can't, and neither can upload", async () => {
    const signed = await clients.a.storage.from("lesson-files").createSignedUrl(lessonFilePath, 60);
    expect(signed.error).toBeNull();
    expect((await fetch(signed.data!.signedUrl)).status).toBe(200);

    const denied = await clients.b.storage.from("lesson-files").createSignedUrl(lessonFilePath, 60);
    expect(denied.error).not.toBeNull();
    expect((await clients.b.storage.from("lesson-files").download(lessonFilePath)).error).not.toBeNull();

    for (const who of ["a", "b"] as const) {
      const upload = await clients[who].storage.from("lesson-files").createSignedUploadUrl(`lessons/rls-${run}/hack.pdf`);
      expect(upload.error, who).not.toBeNull();
    }
  });

  it("admin uploads through a signed URL, reads its info and removes it", async () => {
    const path = `lessons/rls-${run}/admin.pdf`;
    uploaded.push(path);
    const storage = clients.admin.storage.from("lesson-files");
    const signed = await storage.createSignedUploadUrl(path);
    expect(signed.error).toBeNull();
    const up = await storage.uploadToSignedUrl(path, signed.data!.token, new Blob(["%PDF-1"], { type: "application/pdf" }));
    expect(up.error).toBeNull();

    const info = await storage.info(path);
    expect(info.error).toBeNull();
    expect(info.data?.size).toBe(6);
    expect(info.data?.contentType).toBe("application/pdf");

    const removed = await storage.remove([path]);
    expect(removed.error).toBeNull();
    expect(removed.data).toHaveLength(1);
  });

  it("the bucket rejects a type outside its list", async () => {
    const path = `lessons/rls-${run}/bad.exe`;
    uploaded.push(path);
    const signed = await clients.admin.storage.from("lesson-files").createSignedUploadUrl(path);
    const up = await clients.admin.storage
      .from("lesson-files")
      .uploadToSignedUrl(path, signed.data!.token, new Blob(["x"], { type: "application/octet-stream" }));
    expect(up.error).not.toBeNull();
  });
});
