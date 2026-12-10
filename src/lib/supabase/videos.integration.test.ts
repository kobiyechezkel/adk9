// @vitest-environment node
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "./database.types";

/**
 * Integration test for the courses / lessons / videos migration, against the hosted project
 * (there is no local stack). Checks the pointer rule, the forward-only rule, the promotion rule
 * in apply_video_status, and who may read or write. Skipped unless the project URL, publishable key
 * and service-role key are set, read from the environment or from .env.local.
 * Design: docs/designs/lesson-video-pipeline.md, step 3.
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
const CHECK_VIOLATION = "23514";
const FOREIGN_KEY_VIOLATION = "23503";
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

type Who = "student" | "admin";
type Client = SupabaseClient<Database>;

describe.skipIf(!enabled)("courses, lessons and videos", () => {
  const run = randomUUID().slice(0, 8);
  const password = `Vid-${randomUUID()}`;
  const userIds = {} as Record<Who, string>;
  const clients = {} as Record<Who, Client>;
  const lessonIds: string[] = [];
  let service: Client;
  let courseId: string;
  let upload = 0;

  async function newLesson(status: "draft" | "published" = "draft"): Promise<string> {
    const { data, error } = await service
      .from("lessons")
      .insert({ course_id: courseId, slug: `lesson-${lessonIds.length}`, title: "Test lesson", status })
      .select("id")
      .single();
    if (error) throw error;
    lessonIds.push(data.id);
    return data.id;
  }

  /** A pending video row, inserted the way the server action does it. */
  async function newVideo(lessonId: string): Promise<string> {
    const id = randomUUID();
    const { error } = await service.from("videos").insert({ id, lesson_id: lessonId, upload_id: `up-${run}-${upload++}` });
    if (error) throw error;
    return id;
  }

  function apply(videoId: string, status: "ready" | "failed") {
    return service.rpc("apply_video_status", {
      p_video_id: videoId,
      p_status: status,
      ...(status === "ready"
        ? { p_asset_id: `as-${videoId}`, p_playback_id: `pb-${videoId}`, p_duration_s: 600 }
        : { p_error: "test failure" }),
    });
  }

  async function currentVideo(lessonId: string): Promise<string | null> {
    const { data, error } = await service.from("lessons").select("current_video_id").eq("id", lessonId).single();
    if (error) throw error;
    return data.current_video_id;
  }

  beforeAll(async () => {
    service = createClient<Database>(url!, serviceKey!, noSession);

    for (const who of ["student", "admin"] as const) {
      const { data, error } = await service.auth.admin.createUser({
        email: `videos-test-${run}-${who}@example.com`,
        password,
        email_confirm: true,
      });
      if (error || !data.user) throw error ?? new Error("createUser failed");
      userIds[who] = data.user.id;
    }
    const promoted = await service.from("profiles").update({ role: "admin" }).eq("id", userIds.admin);
    if (promoted.error) throw promoted.error;

    for (const who of ["student", "admin"] as const) {
      const client = createClient<Database>(url!, publishableKey!, noSession);
      const { error } = await client.auth.signInWithPassword({ email: `videos-test-${run}-${who}@example.com`, password });
      if (error) throw error;
      clients[who] = client;
    }

    const course = await service
      .from("courses")
      .insert({ slug: `videos-test-${run}`, title: "Videos test course" })
      .select("id")
      .single();
    if (course.error) throw course.error;
    courseId = course.data.id;
  }, 60_000);

  afterAll(async () => {
    // Foreign keys are `restrict`: clear the pointers, then delete videos, lessons, the course, the users.
    if (lessonIds.length) {
      await service.from("lessons").update({ current_video_id: null }).in("id", lessonIds);
      await service.from("videos").delete().in("lesson_id", lessonIds);
      await service.from("lessons").delete().in("id", lessonIds);
    }
    if (courseId) await service.from("courses").delete().eq("id", courseId);
    await Promise.all(Object.values(userIds).map((id) => service.auth.admin.deleteUser(id)));
  }, 60_000);

  describe("pointer rule", () => {
    it("rejects pointing a lesson at a pending video, even with the service role", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      const { error } = await service.from("lessons").update({ current_video_id: video }).eq("id", lesson);
      expect(error?.code).toBe(CHECK_VIOLATION);
      expect(error?.message).toBe("video_not_ready");
    });

    it("rejects pointing a lesson at a failed video", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      expect((await apply(video, "failed")).error).toBeNull();
      const { error } = await service.from("lessons").update({ current_video_id: video }).eq("id", lesson);
      expect(error?.message).toBe("video_not_ready");
    });

    it("rejects pointing a lesson at a ready video of another lesson", async () => {
      const lesson = await newLesson();
      const other = await newLesson();
      const video = await newVideo(other);
      expect((await apply(video, "ready")).error).toBeNull();
      const { error } = await service.from("lessons").update({ current_video_id: video }).eq("id", lesson);
      expect(error?.code).toBe(CHECK_VIOLATION);
      expect(error?.message).toBe("video_wrong_lesson");
    });

    it("allows a published lesson with no video", async () => {
      const lesson = await newLesson("published");
      expect(await currentVideo(lesson)).toBeNull();
    });
  });

  describe("apply_video_status and promotion", () => {
    it("moves pending to ready and sets the pointer; a later event changes nothing", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      const ready = await apply(video, "ready");
      expect(ready.error).toBeNull();
      expect(ready.data).toBe("ready");
      expect(await currentVideo(lesson)).toBe(video);

      const again = await apply(video, "failed");
      expect(again.error).toBeNull();
      expect(again.data).toBe("ready");
      const { data } = await service.from("videos").select("status, playback_id").eq("id", video).single();
      expect(data).toEqual({ status: "ready", playback_id: `pb-${video}` });
    });

    it("returns null for an unknown video id", async () => {
      const { data, error } = await service.rpc("apply_video_status", { p_video_id: randomUUID(), p_status: "ready" });
      expect(error).toBeNull();
      expect(data).toBeNull();
    });

    it("moves the pointer to a ready replacement", async () => {
      const lesson = await newLesson();
      const first = await newVideo(lesson);
      await apply(first, "ready");
      const second = await newVideo(lesson);
      await apply(second, "ready");
      expect(await currentVideo(lesson)).toBe(second);
    });

    it("A ready while a newer B is pending: A waits; when B fails, A becomes current", async () => {
      const lesson = await newLesson();
      const a = await newVideo(lesson);
      const b = await newVideo(lesson);
      await apply(a, "ready");
      expect(await currentVideo(lesson)).toBeNull();
      await apply(b, "failed");
      expect(await currentVideo(lesson)).toBe(a);
    });

    it("A pending, a newer B fails, then A becomes ready: A becomes current", async () => {
      const lesson = await newLesson();
      const a = await newVideo(lesson);
      const b = await newVideo(lesson);
      await apply(b, "failed");
      expect(await currentVideo(lesson)).toBeNull();
      await apply(a, "ready");
      expect(await currentVideo(lesson)).toBe(a);
    });

    it("B ready and current, then an older A becomes ready: the pointer stays on B", async () => {
      const lesson = await newLesson();
      const a = await newVideo(lesson);
      const b = await newVideo(lesson);
      await apply(b, "ready");
      expect(await currentVideo(lesson)).toBe(b);
      await apply(a, "ready");
      expect(await currentVideo(lesson)).toBe(b);
    });

    it("rejects a status other than ready or failed", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      const { error } = await service.rpc("apply_video_status", { p_video_id: video, p_status: "pending" });
      expect(error?.message).toBe("invalid_status");
    });
  });

  describe("forward-only rule", () => {
    it("rejects inserting a ready row: admin has no column grant, the service role hits the trigger", async () => {
      const lesson = await newLesson();
      const row = { id: randomUUID(), lesson_id: lesson, upload_id: `up-${run}-${upload++}`, status: "ready" as const, playback_id: "pb" };

      const asAdmin = await clients.admin.from("videos").insert(row);
      expect(asAdmin.error?.code).toBe(PERMISSION_DENIED);

      const asService = await service.from("videos").insert(row);
      expect(asService.error?.code).toBe(CHECK_VIOLATION);
      expect(asService.error?.message).toBe("video_status_final");
    });

    it("lets an admin insert a pending row with id, lesson_id and upload_id only", async () => {
      const lesson = await newLesson();
      const id = randomUUID();
      const { error } = await clients.admin.from("videos").insert({ id, lesson_id: lesson, upload_id: `up-${run}-${upload++}` });
      expect(error).toBeNull();
      const { data } = await service.from("videos").select("status, provider").eq("id", id).single();
      expect(data).toEqual({ status: "pending", provider: "mux" });
    });

    it("an admin cannot update a video's status", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      const { error } = await clients.admin.from("videos").update({ status: "failed" }).eq("id", video);
      expect(error?.code).toBe(PERMISSION_DENIED);
    });

    it("rejects moving a ready row back to pending, even with the service role", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      await apply(video, "ready");
      const { error } = await service.from("videos").update({ status: "pending" }).eq("id", video);
      expect(error?.code).toBe(CHECK_VIOLATION);
      expect(error?.message).toBe("video_status_final");
    });

    it("rejects changing a video's lesson", async () => {
      const lesson = await newLesson();
      const other = await newLesson();
      const video = await newVideo(lesson);
      const { error } = await service.from("videos").update({ lesson_id: other }).eq("id", video);
      expect(error?.code).toBe(CHECK_VIOLATION);
      expect(error?.message).toBe("video_immutable");
    });

    it("rejects a ready row without a playback id", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      const { error } = await service.from("videos").update({ status: "ready" }).eq("id", video);
      expect(error?.code).toBe(CHECK_VIOLATION);
    });
  });

  describe("schema details", () => {
    it("updates updated_at on update", async () => {
      const lesson = await newLesson();
      const before = await service.from("lessons").select("updated_at").eq("id", lesson).single();
      const after = await service.from("lessons").update({ title: "Renamed" }).eq("id", lesson).select("updated_at").single();
      expect(after.error).toBeNull();
      expect(new Date(after.data!.updated_at).getTime()).toBeGreaterThan(new Date(before.data!.updated_at).getTime());
    });

    it("rejects an entitlement for an unknown course", async () => {
      const { error } = await service
        .from("entitlements")
        .insert({ user_id: userIds.student, kind: "purchase", course_id: randomUUID() });
      expect(error?.code).toBe(FOREIGN_KEY_VIOLATION);
    });
  });

  describe("access", () => {
    it("a guest sees no draft course or its lessons, and cannot read videos", async () => {
      await newLesson("published"); // published, but its course is a draft, so still hidden
      const guest = createClient<Database>(url!, publishableKey!, noSession);
      const courses = await guest.from("courses").select("id").eq("id", courseId);
      const lessons = await guest.from("lessons").select("id").eq("course_id", courseId);
      expect(courses.error).toBeNull();
      expect(courses.data).toEqual([]);
      expect(lessons.error).toBeNull();
      expect(lessons.data).toEqual([]);
      const videos = await guest.from("videos").select("id");
      expect(videos.error?.code).toBe(PERMISSION_DENIED);
    });

    it("a student sees no rows of the draft test course, its lessons or videos", async () => {
      const lesson = await newLesson("published");
      await newVideo(lesson);
      // Filtered to this test's rows: other runs (and real content) may have published courses.
      const results = await Promise.all([
        clients.student.from("courses").select("id").eq("id", courseId),
        clients.student.from("lessons").select("id").eq("course_id", courseId),
        clients.student.from("videos").select("id").eq("lesson_id", lesson),
      ]);
      for (const { data, error } of results) {
        expect(error).toBeNull();
        expect(data).toEqual([]);
      }
    });

    it("an admin sees the test course, its lessons and videos", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      const courses = await clients.admin.from("courses").select("id").eq("id", courseId);
      expect(courses.data).toEqual([{ id: courseId }]);
      const lessons = await clients.admin.from("lessons").select("id").eq("id", lesson);
      expect(lessons.data).toEqual([{ id: lesson }]);
      const videos = await clients.admin.from("videos").select("id").eq("id", video);
      expect(videos.data).toEqual([{ id: video }]);
    });

    it("an admin can edit lesson and course content but not move the video pointer", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      await apply(video, "ready");

      const title = await clients.admin.from("lessons").update({ title: "Edited by admin" }).eq("id", lesson).select("title");
      expect(title.error).toBeNull();
      expect(title.data).toEqual([{ title: "Edited by admin" }]);
      const course = await clients.admin.from("courses").update({ title: "Course edited" }).eq("id", courseId).select("title");
      expect(course.error).toBeNull();

      const pointer = await clients.admin.from("lessons").update({ current_video_id: null }).eq("id", lesson);
      expect(pointer.error?.code).toBe(PERMISSION_DENIED);
      expect(await currentVideo(lesson)).toBe(video);
    });

    it("a signed-in user cannot call apply_video_status", async () => {
      const lesson = await newLesson();
      const video = await newVideo(lesson);
      const { error } = await clients.admin.rpc("apply_video_status", { p_video_id: video, p_status: "ready", p_playback_id: "pb" });
      expect(error).not.toBeNull();
      const { data } = await service.from("videos").select("status").eq("id", video).single();
      expect(data?.status).toBe("pending");
    });
  });
});
