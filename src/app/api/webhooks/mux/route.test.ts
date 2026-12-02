// @vitest-environment node
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ rpc }) }));

const { POST } = await import("./route");

const SECRET = "whsec_test";
const VIDEO_ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

function request(body: string, signature?: string) {
  const t = Math.floor(Date.now() / 1000);
  const header = signature ?? `t=${t},v1=${createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex")}`;
  return new Request("http://localhost/api/webhooks/mux", { method: "POST", body, headers: { "mux-signature": header } });
}

const ready = (passthrough = VIDEO_ID) =>
  JSON.stringify({ type: "video.asset.ready", id: "evt_1", data: { id: "as_1", passthrough, playback_ids: [{ id: "pb_1" }], duration: 600 } });

beforeEach(() => {
  vi.stubEnv("MUX_WEBHOOK_SECRET", SECRET);
  rpc.mockReset();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/webhooks/mux", () => {
  it("answers 401 to a bad signature and writes nothing", async () => {
    const res = await POST(request(ready(), "t=1,v1=deadbeef"));
    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers 200 to an event it ignores and writes nothing", async () => {
    const body = JSON.stringify({ type: "video.asset.created", id: "evt_2", data: { id: "as_1", passthrough: VIDEO_ID } });
    expect((await POST(request(body))).status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers 200 to a handled event with a non-UUID passthrough and writes nothing", async () => {
    expect((await POST(request(ready("not-a-uuid")))).status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers 200 to invalid JSON and to a ready event without a playback id, and writes nothing", async () => {
    expect((await POST(request("{not json"))).status).toBe(200);
    const noPlayback = JSON.stringify({ type: "video.asset.ready", id: "evt_3", data: { id: "as_1", passthrough: VIDEO_ID, playback_ids: [] } });
    expect((await POST(request(noPlayback))).status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("applies a ready event once with the mapped arguments", async () => {
    rpc.mockResolvedValue({ data: "ready", error: null });
    expect((await POST(request(ready()))).status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("apply_video_status", {
      p_video_id: VIDEO_ID,
      p_status: "ready",
      p_asset_id: "as_1",
      p_playback_id: "pb_1",
      p_duration_s: 600,
      p_error: undefined,
    });
  });

  it("answers 200 to an unknown video id", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect((await POST(request(ready()))).status).toBe(200);
  });

  it("answers 500 to a database error so Mux retries", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "db down" } });
    expect((await POST(request(ready()))).status).toBe(500);
  });

  it("answers 500 when the webhook secret is missing", async () => {
    vi.stubEnv("MUX_WEBHOOK_SECRET", "");
    expect((await POST(request(ready()))).status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });
});
