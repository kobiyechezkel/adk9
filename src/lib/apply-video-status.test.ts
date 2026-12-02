// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));

const { applyVideoStatus } = await import("./apply-video-status");
const VIDEO_ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

beforeEach(() => rpc.mockReset());

describe("applyVideoStatus", () => {
  it("passes the mapped arguments and returns the new status", async () => {
    rpc.mockResolvedValue({ data: "ready", error: null });
    await expect(applyVideoStatus(VIDEO_ID, { status: "ready", assetId: "as_1", playbackId: "pb_1", durationS: 600 })).resolves.toBe("ready");
    expect(rpc).toHaveBeenCalledWith("apply_video_status", {
      p_video_id: VIDEO_ID,
      p_status: "ready",
      p_asset_id: "as_1",
      p_playback_id: "pb_1",
      p_duration_s: 600,
      p_error: undefined,
    });
  });

  it("returns null for an unknown video id", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(applyVideoStatus(VIDEO_ID, { status: "failed", error: "x" })).resolves.toBeNull();
  });

  it("throws on a database error", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "db down" } });
    await expect(applyVideoStatus(VIDEO_ID, { status: "failed" })).rejects.toThrow("db down");
  });
});
