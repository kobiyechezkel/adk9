import "server-only";
import type { VideoStatus, VideoUpdate } from "@/lib/mux";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Calls apply_video_status through the admin client. The one place that narrows its result:
 * the generated types say it never returns null, but it does for an unknown video id.
 * Used by the webhook and, through syncVideoStatus, by admin-checked server code (design exception).
 * Throws on a database error; `.rpc()` itself doesn't throw.
 */
export async function applyVideoStatus(videoId: string, update: VideoUpdate): Promise<VideoStatus | null> {
  const { data, error } = await createSupabaseAdminClient().rpc("apply_video_status", {
    p_video_id: videoId,
    p_status: update.status,
    p_asset_id: update.assetId,
    p_playback_id: update.playbackId,
    p_duration_s: update.durationS,
    p_error: update.error,
  });
  if (error) throw new Error(error.message);
  return (data as VideoStatus | null) ?? null;
}
