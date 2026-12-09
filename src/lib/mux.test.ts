// @vitest-environment node
import { createHmac, generateKeyPairSync } from "node:crypto";
import { exportPKCS8, generateKeyPair, jwtVerify, decodeProtectedHeader } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getVideoState, muxEnv, parseWebhook, signedPlaybackUrl, createUpload } = await import("./mux");

const SECRET = "whsec_test";
const VIDEO_ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

function sign(body: string, t = Math.floor(Date.now() / 1000)) {
  const sig = createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex");
  return `t=${t},v1=${sig}`;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify({ data }), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.stubEnv("MUX_TOKEN_ID", "token-id");
  vi.stubEnv("MUX_TOKEN_SECRET", "token-secret");
  vi.stubEnv("MUX_WEBHOOK_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("muxEnv", () => {
  it("throws a clear error naming a missing variable", () => {
    vi.stubEnv("MUX_SIGNING_KEY_ID", "");
    expect(() => muxEnv("MUX_SIGNING_KEY_ID")).toThrow("MUX_SIGNING_KEY_ID is not set");
  });

  it("reads only what is asked for: the webhook secret alone is enough to parse a webhook", async () => {
    vi.stubEnv("MUX_TOKEN_ID", "");
    vi.stubEnv("MUX_SIGNING_PRIVATE_KEY", "");
    const body = JSON.stringify({ type: "video.asset.created", id: "e1", data: {} });
    const result = await parseWebhook(body, sign(body));
    expect(result.ok).toBe(true);
  });
});

describe("createUpload", () => {
  it("creates a signed-policy upload with the video id as passthrough and a 24 h timeout", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ id: "up_1", url: "https://storage.mux.com/up_1" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(createUpload(VIDEO_ID, "https://example.com")).resolves.toEqual({
      uploadId: "up_1",
      url: "https://storage.mux.com/up_1",
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.mux.com/video/v1/uploads");
    expect(init.headers.Authorization).toBe(`Basic ${btoa("token-id:token-secret")}`);
    expect(JSON.parse(init.body)).toEqual({
      cors_origin: "https://example.com",
      timeout: 86400,
      new_asset_settings: { playback_policies: ["signed"], video_quality: "basic", passthrough: VIDEO_ID },
    });
  });

  it("throws a clear error when a 2xx answer has no JSON body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>proxy</html>", { status: 200 })));
    await expect(createUpload(VIDEO_ID, "x")).rejects.toThrow("returned no data (status 200)");
  });

  it("throws with Mux's message on a non-2xx answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { messages: ["bad origin"] } }), { status: 400 })));
    await expect(createUpload(VIDEO_ID, "x")).rejects.toThrow("400 bad origin");
  });
});

describe("getVideoState", () => {
  function mockMux(upload: object, asset?: object) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url.includes("/uploads/") ? json(upload) : json(asset))),
    );
  }

  it.each([
    [{ status: "waiting" }, undefined, "pending"],
    [{ status: "asset_created" }, undefined, "pending"],
    [{ status: "errored", error: { message: "boom" } }, undefined, "failed"],
    [{ status: "cancelled" }, undefined, "failed"],
    [{ status: "timed_out" }, undefined, "failed"],
    [{ status: "asset_created", asset_id: "as_1" }, { status: "preparing" }, "pending"],
    [{ status: "asset_created", asset_id: "as_1" }, { status: "ready", playback_ids: [{ id: "pb_1" }], duration: 612.5 }, "ready"],
    [{ status: "asset_created", asset_id: "as_1" }, { status: "errored", errors: { messages: ["bad file"] } }, "failed"],
  ])("upload %j, asset %j -> %s", async (upload, asset, expected) => {
    mockMux(upload, asset);
    expect((await getVideoState("up_1")).status).toBe(expected);
  });

  it("returns the playback id and duration for a ready asset", async () => {
    mockMux({ status: "asset_created", asset_id: "as_1" }, { status: "ready", playback_ids: [{ id: "pb_1" }], duration: 612.5 });
    expect(await getVideoState("up_1")).toEqual({ status: "ready", assetId: "as_1", playbackId: "pb_1", durationS: 612.5, error: null });
  });

  it("takes the failure text from the asset, the upload, or a fixed Hebrew text", async () => {
    mockMux({ status: "asset_created", asset_id: "as_1" }, { status: "errored", errors: { messages: ["a", "b"] } });
    expect((await getVideoState("up_1")).error).toBe("a; b");
    mockMux({ status: "errored", error: { message: "boom" } });
    expect((await getVideoState("up_1")).error).toBe("boom");
    mockMux({ status: "timed_out" });
    expect((await getVideoState("up_1")).error).toBe("ההעלאה לא הושלמה");
  });

  it("keeps a ready asset without a playback id pending", async () => {
    mockMux({ status: "asset_created", asset_id: "as_1" }, { status: "ready", playback_ids: [] });
    expect((await getVideoState("up_1")).status).toBe("pending");
  });

  it("passes the abort signal to fetch", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ status: "waiting" }));
    vi.stubGlobal("fetch", fetchMock);
    const signal = AbortSignal.timeout(3000);
    await getVideoState("up_1", signal);
    expect(fetchMock.mock.calls[0][1].signal).toBe(signal);
  });
});

describe("parseWebhook", () => {
  const ready = JSON.stringify({
    type: "video.asset.ready",
    id: "evt_1",
    data: { id: "as_1", passthrough: VIDEO_ID, playback_ids: [{ id: "pb_1" }], duration: 600 },
  });

  it("accepts a valid signature and maps video.asset.ready", async () => {
    expect(await parseWebhook(ready, sign(ready))).toEqual({
      ok: true,
      event: {
        type: "video.asset.ready",
        id: "evt_1",
        videoId: VIDEO_ID,
        malformed: false,
        update: { status: "ready", assetId: "as_1", playbackId: "pb_1", durationS: 600 },
      },
    });
  });

  it("rejects a wrong signature, a missing header, a stale timestamp and a changed body", async () => {
    expect(await parseWebhook(ready, "t=1,v1=deadbeef")).toEqual({ ok: false });
    expect(await parseWebhook(ready, null)).toEqual({ ok: false });
    const stale = Math.floor(Date.now() / 1000) - 301;
    expect(await parseWebhook(ready, sign(ready, stale))).toEqual({ ok: false });
    expect(await parseWebhook(ready.replace("pb_1", "pb_2"), sign(ready))).toEqual({ ok: false });
  });

  it("maps video.asset.errored", async () => {
    const body = JSON.stringify({ type: "video.asset.errored", id: "evt_2", data: { id: "as_1", passthrough: VIDEO_ID, errors: { messages: ["bad"] } } });
    const result = await parseWebhook(body, sign(body));
    expect(result.ok && result.event.update).toEqual({ status: "failed", assetId: "as_1", error: "bad" });
  });

  it("maps video.upload.errored, reading passthrough from new_asset_settings", async () => {
    const body = JSON.stringify({
      type: "video.upload.errored",
      id: "evt_3",
      data: { id: "up_1", new_asset_settings: { passthrough: VIDEO_ID }, error: { message: "upload failed" } },
    });
    const result = await parseWebhook(body, sign(body));
    expect(result.ok && result.event).toMatchObject({ videoId: VIDEO_ID, update: { status: "failed", error: "upload failed" } });
  });

  it("maps video.upload.cancelled to failed, reading passthrough from new_asset_settings", async () => {
    const body = JSON.stringify({ type: "video.upload.cancelled", id: "evt_6", data: { id: "up_1", new_asset_settings: { passthrough: VIDEO_ID } } });
    const result = await parseWebhook(body, sign(body));
    expect(result.ok && result.event).toMatchObject({
      videoId: VIDEO_ID,
      malformed: false,
      update: { status: "failed", error: "ההעלאה לא הושלמה" },
    });
  });

  it("gives update: null for an event it doesn't handle", async () => {
    const body = JSON.stringify({ type: "video.asset.created", id: "evt_4", data: { id: "as_1", passthrough: VIDEO_ID } });
    const result = await parseWebhook(body, sign(body));
    expect(result.ok && result.event).toMatchObject({ update: null, malformed: false });
  });

  it("gives videoId: null for a passthrough that isn't a UUID", async () => {
    const body = ready.replace(VIDEO_ID, "not-a-uuid");
    const result = await parseWebhook(body, sign(body));
    expect(result.ok && result.event.videoId).toBeNull();
  });

  it("marks invalid JSON and a ready event without a playback id as malformed", async () => {
    const broken = "{not json";
    expect(await parseWebhook(broken, sign(broken))).toMatchObject({ ok: true, event: { malformed: true, update: null } });

    const noPlayback = JSON.stringify({ type: "video.asset.ready", id: "evt_5", data: { id: "as_1", passthrough: VIDEO_ID, playback_ids: [] } });
    expect(await parseWebhook(noPlayback, sign(noPlayback))).toMatchObject({ ok: true, event: { malformed: true, update: null } });
  });

  it("throws when MUX_WEBHOOK_SECRET is missing", async () => {
    vi.stubEnv("MUX_WEBHOOK_SECRET", "");
    await expect(parseWebhook(ready, sign(ready))).rejects.toThrow("MUX_WEBHOOK_SECRET is not set");
  });
});

describe("signedPlaybackUrl", () => {
  it("signs an RS256 token for the playback id that expires in about 2 hours", async () => {
    const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
    vi.stubEnv("MUX_SIGNING_KEY_ID", "key_1");
    vi.stubEnv("MUX_SIGNING_PRIVATE_KEY", await exportPKCS8(privateKey));

    const url = new URL(await signedPlaybackUrl("pb_1", 7200));
    expect(url.origin + url.pathname).toBe("https://stream.mux.com/pb_1.m3u8");
    const token = url.searchParams.get("token")!;

    expect(decodeProtectedHeader(token)).toEqual({ alg: "RS256", kid: "key_1" });
    const { payload } = await jwtVerify(token, publicKey, { audience: "v", subject: "pb_1" });
    expect(payload.kid).toBe("key_1");
    const secondsLeft = payload.exp! - Math.floor(Date.now() / 1000);
    expect(secondsLeft).toBeGreaterThan(7190);
    expect(secondsLeft).toBeLessThanOrEqual(7200);
  });

  it("accepts a PKCS#8 key stored as base64 of the PEM", async () => {
    const { privateKey } = await generateKeyPair("RS256", { extractable: true });
    vi.stubEnv("MUX_SIGNING_KEY_ID", "key_1");
    vi.stubEnv("MUX_SIGNING_PRIVATE_KEY", btoa(await exportPKCS8(privateKey)));
    await expect(signedPlaybackUrl("pb_1", 60)).resolves.toContain("token=");
  });

  it("refuses a PKCS#1 key (the format Mux hands out) with a conversion hint", async () => {
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs1", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    vi.stubEnv("MUX_SIGNING_KEY_ID", "key_1");
    vi.stubEnv("MUX_SIGNING_PRIVATE_KEY", btoa(privateKey));
    await expect(signedPlaybackUrl("pb_1", 60)).rejects.toThrow("openssl pkcs8 -topk8 -nocrypt");
  });
});
