import "server-only";
import { importPKCS8, SignJWT } from "jose";
import type { Database } from "@/lib/supabase/database.types";

/**
 * The only module that knows about Mux (design: docs/designs/lesson-video-pipeline.md, step 4).
 * Plain fetch + WebCrypto + jose, no Mux SDK.
 * Mux codes are mapped to our three statuses here and never reach the database.
 */

export type VideoStatus = Database["public"]["Enums"]["video_status"];

/** Arguments for apply_video_status, minus the video id. */
export type VideoUpdate = {
  status: Exclude<VideoStatus, "pending">;
  assetId?: string;
  playbackId?: string;
  durationS?: number;
  error?: string;
};

export type VideoState = {
  status: VideoStatus;
  assetId: string | null;
  playbackId: string | null;
  durationS: number | null;
  error: string | null;
};

export type WebhookEvent = {
  type: string | null;
  id: string | null;
  videoId: string | null;
  update: VideoUpdate | null;
  malformed: boolean;
};

export const PREVIEW_TOKEN_TTL_SECONDS = 7200;

const API = "https://api.mux.com/video/v1";
const SIGNATURE_TOLERANCE_SECONDS = 300;
const UPLOAD_NOT_COMPLETED = "ההעלאה לא הושלמה";
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type MuxVar = "MUX_TOKEN_ID" | "MUX_TOKEN_SECRET" | "MUX_WEBHOOK_SECRET" | "MUX_SIGNING_KEY_ID" | "MUX_SIGNING_PRIVATE_KEY";

/** Reads only the variables the calling path needs, so a missing signing key can't break webhooks or uploads. */
export function muxEnv<K extends MuxVar>(...names: K[]): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is not set (server-only, see .env.example).`);
    out[name] = value;
  }
  return out;
}

async function muxFetch(path: string, init: RequestInit = {}): Promise<unknown> {
  const { MUX_TOKEN_ID, MUX_TOKEN_SECRET } = muxEnv("MUX_TOKEN_ID", "MUX_TOKEN_SECRET");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${btoa(`${MUX_TOKEN_ID}:${MUX_TOKEN_SECRET}`)}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (body as { error?: { messages?: string[] } } | null)?.error?.messages?.join("; ");
    throw new Error(`Mux ${init.method ?? "GET"} ${path} failed: ${res.status}${message ? ` ${message}` : ""}`);
  }
  const data = (body as { data?: unknown } | null)?.data;
  if (data == null) throw new Error(`Mux ${init.method ?? "GET"} ${path} returned no data (status ${res.status})`);
  return data;
}

/** Creates a resumable direct upload. `videoId` comes back on every event as passthrough. */
export async function createUpload(videoId: string, corsOrigin: string): Promise<{ uploadId: string; url: string }> {
  const data = (await muxFetch("/uploads", {
    method: "POST",
    body: JSON.stringify({
      cors_origin: corsOrigin,
      timeout: 86400,
      new_asset_settings: { playback_policies: ["signed"], video_quality: "basic", passthrough: videoId },
    }),
  })) as { id: string; url: string };
  return { uploadId: data.id, url: data.url };
}

type MuxUpload = { status: string; asset_id?: string; error?: { message?: string } };
type MuxAsset = { status: string; playback_ids?: { id: string }[]; duration?: number; errors?: { messages?: string[] } };

/** Reads an upload and, once Mux has made one, its asset. Already mapped to our statuses. */
export async function getVideoState(uploadId: string, signal?: AbortSignal): Promise<VideoState> {
  const upload = (await muxFetch(`/uploads/${encodeURIComponent(uploadId)}`, { signal })) as MuxUpload;
  const base = { assetId: upload.asset_id ?? null, playbackId: null, durationS: null, error: null };

  if (upload.status === "errored") return { ...base, status: "failed", error: upload.error?.message ?? UPLOAD_NOT_COMPLETED };
  if (upload.status === "cancelled" || upload.status === "timed_out") {
    return { ...base, status: "failed", error: UPLOAD_NOT_COMPLETED };
  }
  if (!upload.asset_id) return { ...base, status: "pending" };

  const asset = (await muxFetch(`/assets/${encodeURIComponent(upload.asset_id)}`, { signal })) as MuxAsset;
  if (asset.status === "errored") {
    return { ...base, status: "failed", error: asset.errors?.messages?.join("; ") ?? UPLOAD_NOT_COMPLETED };
  }
  const playbackId = asset.playback_ids?.[0]?.id ?? null;
  // A ready asset without a playback id can't go live (the database requires one), so it stays pending.
  if (asset.status === "ready" && playbackId) {
    return { ...base, status: "ready", playbackId, durationS: asset.duration ?? null };
  }
  return { ...base, status: "pending" };
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function validSignature(rawBody: string, header: string | null, nowMs: number): Promise<boolean> {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !/^\d+$/.test(t) || sigs.length === 0) return false;
  if (Math.abs(nowMs / 1000 - Number(t)) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const { MUX_WEBHOOK_SECRET } = muxEnv("MUX_WEBHOOK_SECRET");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(MUX_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${rawBody}`)));
  return sigs.some((sig) => timingSafeEqual(sig, expected));
}

const MALFORMED: WebhookEvent = { type: null, id: null, videoId: null, update: null, malformed: true };

/**
 * Verifies the `mux-signature` header and maps the event. Throws only when MUX_WEBHOOK_SECRET is missing.
 * Malformed payloads come back as `malformed: true` so the route can answer 200 and stop Mux retrying.
 */
export async function parseWebhook(
  rawBody: string,
  signatureHeader: string | null,
  now = Date.now(),
): Promise<{ ok: false } | { ok: true; event: WebhookEvent }> {
  if (!(await validSignature(rawBody, signatureHeader, now))) return { ok: false };

  let body: { type?: unknown; id?: unknown; data?: Record<string, unknown> };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { ok: true, event: MALFORMED };
  }
  if (!body || typeof body !== "object" || !body.data || typeof body.data !== "object") {
    return { ok: true, event: MALFORMED };
  }

  const type = typeof body.type === "string" ? body.type : null;
  const id = typeof body.id === "string" ? body.id : null;
  const data = body.data as {
    id?: unknown;
    passthrough?: unknown;
    new_asset_settings?: { passthrough?: unknown };
    playback_ids?: { id?: unknown }[];
    duration?: unknown;
    errors?: { messages?: unknown };
    error?: { message?: unknown };
  };
  // Upload events carry passthrough inside new_asset_settings; asset events carry it at the top.
  const rawPassthrough = type?.startsWith("video.upload.") ? data.new_asset_settings?.passthrough : data.passthrough;
  const videoId = typeof rawPassthrough === "string" && UUID.test(rawPassthrough) ? rawPassthrough : null;

  switch (type) {
    case "video.asset.ready": {
      const playbackId = data.playback_ids?.[0]?.id;
      if (typeof data.id !== "string" || typeof playbackId !== "string") {
        return { ok: true, event: { ...MALFORMED, type, id } };
      }
      const durationS = typeof data.duration === "number" ? data.duration : undefined;
      return { ok: true, event: { type, id, videoId, malformed: false, update: { status: "ready", assetId: data.id, playbackId, durationS } } };
    }
    case "video.asset.errored": {
      if (typeof data.id !== "string") return { ok: true, event: { ...MALFORMED, type, id } };
      const messages = Array.isArray(data.errors?.messages) ? data.errors.messages.filter((m) => typeof m === "string") : [];
      const error = messages.length ? messages.join("; ") : UPLOAD_NOT_COMPLETED;
      return { ok: true, event: { type, id, videoId, malformed: false, update: { status: "failed", assetId: data.id, error } } };
    }
    case "video.upload.errored": {
      const error = typeof data.error?.message === "string" ? data.error.message : UPLOAD_NOT_COMPLETED;
      return { ok: true, event: { type, id, videoId, malformed: false, update: { status: "failed", error } } };
    }
    // A cancelled upload would otherwise stay pending and block an older ready video from going live.
    case "video.upload.cancelled":
      return { ok: true, event: { type, id, videoId, malformed: false, update: { status: "failed", error: UPLOAD_NOT_COMPLETED } } };
    default:
      return { ok: true, event: { type, id, videoId, malformed: false, update: null } };
  }
}

/**
 * The signing key may be stored as PEM or as base64 of the PEM, but it must be PKCS#8 ("BEGIN PRIVATE KEY").
 * Mux hands out PKCS#1 ("BEGIN RSA PRIVATE KEY"), which jose can't import: convert it once when storing it.
 */
function signingKeyPem(raw: string): string {
  const value = raw.replace(/\\n/g, "\n");
  const pem = value.startsWith("-----BEGIN") ? value : atob(value);
  if (pem.includes("BEGIN RSA PRIVATE KEY")) {
    throw new Error(
      "MUX_SIGNING_PRIVATE_KEY is PKCS#1. Convert it to PKCS#8: openssl pkcs8 -topk8 -nocrypt -in mux.pem -out mux-pkcs8.pem",
    );
  }
  return pem;
}

/** A playback URL with a signed RS256 token (aud "v") that expires after `ttlSeconds`. */
export async function signedPlaybackUrl(playbackId: string, ttlSeconds: number): Promise<string> {
  const { MUX_SIGNING_KEY_ID, MUX_SIGNING_PRIVATE_KEY } = muxEnv("MUX_SIGNING_KEY_ID", "MUX_SIGNING_PRIVATE_KEY");
  const key = await importPKCS8(signingKeyPem(MUX_SIGNING_PRIVATE_KEY), "RS256");
  const token = await new SignJWT({ kid: MUX_SIGNING_KEY_ID }) // Mux documents kid as a body claim too
    .setProtectedHeader({ alg: "RS256", kid: MUX_SIGNING_KEY_ID })
    .setSubject(playbackId)
    .setAudience("v")
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .sign(key);
  return `https://stream.mux.com/${encodeURIComponent(playbackId)}.m3u8?token=${token}`;
}
