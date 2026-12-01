import { parseWebhook, type WebhookEvent } from "@/lib/mux";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Mux webhook (design step 6). The fast path for video status; the page-load refresh and the
 * refresh button repair anything it misses. Answers 200 for anything Mux shouldn't retry, 500 only
 * when retrying can help (missing config, database error).
 */

function log(level: "info" | "warn" | "error", event: Partial<WebhookEvent>, fields: Record<string, unknown>) {
  console[level](JSON.stringify({ scope: "mux-webhook", type: event.type, eventId: event.id, videoId: event.videoId, ...fields }));
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();

  let parsed: Awaited<ReturnType<typeof parseWebhook>>;
  try {
    parsed = await parseWebhook(rawBody, request.headers.get("mux-signature"));
  } catch (err) {
    log("error", {}, { signature: "unchecked", error: err instanceof Error ? err.message : String(err) });
    return new Response(null, { status: 500 });
  }

  if (!parsed.ok) {
    log("warn", {}, { signature: "invalid" });
    return new Response(null, { status: 401 });
  }

  const { event } = parsed;
  if (event.malformed) {
    log("warn", event, { signature: "valid", result: "malformed" });
    return new Response(null, { status: 200 });
  }
  if (!event.update) {
    log("info", event, { signature: "valid", result: "ignored" });
    return new Response(null, { status: 200 });
  }
  if (!event.videoId) {
    log("warn", event, { signature: "valid", result: "no-video-id" });
    return new Response(null, { status: 200 });
  }

  try {
    const { data, error } = await createSupabaseAdminClient().rpc("apply_video_status", {
      p_video_id: event.videoId,
      p_status: event.update.status,
      p_asset_id: event.update.assetId,
      p_playback_id: event.update.playbackId,
      p_duration_s: event.update.durationS,
      p_error: event.update.error,
    });
    if (error) throw new Error(error.message);
    if (data === null) {
      log("warn", event, { signature: "valid", result: "unknown-video" });
      return new Response(null, { status: 200 });
    }
    log("info", event, { signature: "valid", result: data });
    return new Response(null, { status: 200 });
  } catch (err) {
    log("error", event, { signature: "valid", error: err instanceof Error ? err.message : String(err) });
    return new Response(null, { status: 500 });
  }
}
