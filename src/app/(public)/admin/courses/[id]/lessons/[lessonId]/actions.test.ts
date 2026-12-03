// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const createUpload = vi.fn();
const getVideoState = vi.fn();
vi.mock("@/lib/mux", () => ({ createUpload, getVideoState }));

const rpc = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));

// Server client: insert() for createVideoUpload, select().eq().maybeSingle() for refreshVideoStatus.
const insert = vi.fn();
const maybeSingle = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: () => ({ insert, select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

const getCurrentUser = vi.fn();
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));

let origin: string | null = "https://alphadog.test";
vi.mock("next/headers", () => ({ headers: async () => new Headers(origin ? { origin } : {}) }));

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));

const { createVideoUpload, markUploadFailed, refreshVideoStatus } = await import("./actions");
const { syncPendingVideos, syncVideoStatus } = await import("./sync-video-status");

const LESSON = "11111111-1111-4111-8111-111111111111";
const COURSE = "22222222-2222-4222-8222-222222222222";
const VIDEO = "33333333-3333-4333-8333-333333333333";
const FILE = { name: "lesson.mp4", size: 1000, type: "video/mp4" };
const PENDING_ROW = { id: VIDEO, status: "pending", upload_id: "up_1", lesson: { id: LESSON, course_id: COURSE } };
const READY_STATE = { status: "ready", assetId: "as_1", playbackId: "pb_1", durationS: 600, error: null };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://alphadog.test");
  vi.stubEnv("MUX_UPLOAD_ORIGINS", "");
  origin = "https://alphadog.test";
  getCurrentUser.mockResolvedValue({ id: "u", role: "admin" });
  createUpload.mockResolvedValue({ uploadId: "up_1", url: "https://storage.mux.test/up_1" });
  insert.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ data: "ready", error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createVideoUpload", () => {
  it("refuses a non-admin and calls nothing", async () => {
    getCurrentUser.mockResolvedValue({ id: "u", role: "student" });
    expect(await createVideoUpload(LESSON, FILE)).toEqual({ ok: false, message: "אין הרשאה" });
    expect(createUpload).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects a bad file with a message", async () => {
    const result = await createVideoUpload(LESSON, { name: "a.avi", size: 1000, type: "video/x-msvideo" });
    expect(result.ok).toBe(false);
    expect(createUpload).not.toHaveBeenCalled();
  });

  it.each([["missing", null], ["foreign", "https://evil.test"]])("rejects a %s origin without calling Mux", async (_, o) => {
    origin = o;
    expect((await createVideoUpload(LESSON, FILE)).ok).toBe(false);
    expect(createUpload).not.toHaveBeenCalled();
  });

  it("accepts an origin listed in MUX_UPLOAD_ORIGINS", async () => {
    vi.stubEnv("MUX_UPLOAD_ORIGINS", "http://192.168.1.5:3000, https://preview.test");
    origin = "https://preview.test";
    expect((await createVideoUpload(LESSON, FILE)).ok).toBe(true);
    expect(createUpload).toHaveBeenCalledWith(expect.any(String), "https://preview.test");
  });

  it("creates the Mux upload, then inserts the row with the same id", async () => {
    const result = await createVideoUpload(LESSON, FILE);
    expect(result).toEqual({ ok: true, videoId: expect.any(String), uploadUrl: "https://storage.mux.test/up_1" });
    const videoId = (result as { videoId: string }).videoId;
    expect(createUpload).toHaveBeenCalledWith(videoId, "https://alphadog.test");
    expect(insert).toHaveBeenCalledWith({ id: videoId, lesson_id: LESSON, upload_id: "up_1" });
    expect(createUpload.mock.invocationCallOrder[0]).toBeLessThan(insert.mock.invocationCallOrder[0]);
  });

  it("returns the Hebrew message and inserts nothing when Mux fails", async () => {
    createUpload.mockRejectedValue(new Error("mux down"));
    expect(await createVideoUpload(LESSON, FILE)).toEqual({ ok: false, message: "לא ניתן להתחיל העלאה כעת" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns an error when the insert fails", async () => {
    insert.mockResolvedValue({ error: { message: "rls" } });
    expect((await createVideoUpload(LESSON, FILE)).ok).toBe(false);
  });
});

describe("syncPendingVideos", () => {
  it("checks every attempt, records the ready one and reports the failed check", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getVideoState.mockRejectedValueOnce(new Error("mux down")).mockResolvedValueOnce(READY_STATE);
    const result = await syncPendingVideos(
      [
        { id: "older", upload_id: "up_0" },
        { id: VIDEO, upload_id: "up_1" },
      ],
      AbortSignal.timeout(1000),
    );
    expect(result).toEqual({ changed: true, failedIds: ["older"] });
    expect(getVideoState).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("reports no change while everything is still pending", async () => {
    getVideoState.mockResolvedValue({ ...READY_STATE, status: "pending", playbackId: null });
    expect(await syncPendingVideos([{ id: VIDEO, upload_id: "up_1" }], AbortSignal.timeout(1000))).toEqual({
      changed: false,
      failedIds: [],
    });
  });
});

describe("syncVideoStatus", () => {
  it("writes nothing while Mux is pending", async () => {
    getVideoState.mockResolvedValue({ ...READY_STATE, status: "pending", playbackId: null });
    expect(await syncVideoStatus({ id: VIDEO, upload_id: "up_1" }, AbortSignal.timeout(1000))).toBe("pending");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("records a ready result through apply_video_status", async () => {
    getVideoState.mockResolvedValue(READY_STATE);
    expect(await syncVideoStatus({ id: VIDEO, upload_id: "up_1" }, AbortSignal.timeout(1000))).toBe("ready");
    expect(rpc).toHaveBeenCalledWith("apply_video_status", {
      p_video_id: VIDEO,
      p_status: "ready",
      p_asset_id: "as_1",
      p_playback_id: "pb_1",
      p_duration_s: 600,
      p_error: undefined,
    });
  });

  it("throws on an rpc error", async () => {
    getVideoState.mockResolvedValue(READY_STATE);
    rpc.mockResolvedValue({ data: null, error: { message: "db down" } });
    await expect(syncVideoStatus({ id: VIDEO, upload_id: "up_1" }, AbortSignal.timeout(1000))).rejects.toThrow("db down");
  });
});

describe("refreshVideoStatus", () => {
  it("refuses a non-admin", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect(await refreshVideoStatus(VIDEO)).toEqual({ ok: false, message: "אין הרשאה" });
    expect(maybeSingle).not.toHaveBeenCalled();
  });

  it("reports a missing video", async () => {
    maybeSingle.mockResolvedValue({ data: null });
    expect(await refreshVideoStatus(VIDEO)).toEqual({ ok: false, message: "הסרטון לא נמצא" });
  });

  it("returns a final status without calling Mux, and re-renders the page", async () => {
    maybeSingle.mockResolvedValue({ data: { ...PENDING_ROW, status: "failed" } });
    expect(await refreshVideoStatus(VIDEO)).toEqual({ ok: true, status: "failed" });
    expect(getVideoState).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith(`/admin/courses/${COURSE}/lessons/${LESSON}`);
  });

  it("records a ready result and revalidates the lesson page", async () => {
    maybeSingle.mockResolvedValue({ data: PENDING_ROW });
    getVideoState.mockResolvedValue(READY_STATE);
    expect(await refreshVideoStatus(VIDEO)).toEqual({ ok: true, status: "ready" });
    expect(revalidatePath).toHaveBeenCalledWith(`/admin/courses/${COURSE}/lessons/${LESSON}`);
  });

  it("returns the Hebrew message on an rpc error", async () => {
    maybeSingle.mockResolvedValue({ data: PENDING_ROW });
    getVideoState.mockResolvedValue(READY_STATE);
    rpc.mockResolvedValue({ data: null, error: { message: "db down" } });
    expect(await refreshVideoStatus(VIDEO)).toEqual({ ok: false, message: "לא ניתן לבדוק סטטוס כעת" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("returns the Hebrew message on a Mux timeout", async () => {
    maybeSingle.mockResolvedValue({ data: PENDING_ROW });
    getVideoState.mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    expect(await refreshVideoStatus(VIDEO)).toEqual({ ok: false, message: "לא ניתן לבדוק סטטוס כעת" });
  });
});

describe("markUploadFailed", () => {
  it("refuses a non-admin", async () => {
    getCurrentUser.mockResolvedValue({ id: "u", role: "student" });
    expect(await markUploadFailed(VIDEO)).toEqual({ ok: false, message: "אין הרשאה" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("records the attempt as failed with a Hebrew reason", async () => {
    rpc.mockResolvedValue({ data: "failed", error: null });
    expect(await markUploadFailed(VIDEO)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("apply_video_status", expect.objectContaining({ p_video_id: VIDEO, p_status: "failed" }));
  });
});
