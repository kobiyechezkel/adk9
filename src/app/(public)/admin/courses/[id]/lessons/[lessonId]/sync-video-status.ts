import "server-only";
import { applyVideoStatus } from "@/lib/apply-video-status";
import { getVideoState, type VideoStatus } from "@/lib/mux";

/**
 * Asks Mux where an upload stands and, if it reached ready or failed, records that through apply_video_status.
 * Writes nothing while Mux is still pending. Throws on a Mux or database error; callers catch it.
 */
export async function syncVideoStatus(video: { id: string; upload_id: string }, signal: AbortSignal): Promise<VideoStatus> {
  const state = await getVideoState(video.upload_id, signal);
  if (state.status === "pending") return "pending";
  const update = {
    status: state.status,
    assetId: state.assetId ?? undefined,
    playbackId: state.playbackId ?? undefined,
    durationS: state.durationS ?? undefined,
    error: state.error ?? undefined,
  };
  // null means the row is gone (unknown id); report what Mux said.
  return (await applyVideoStatus(video.id, update)) ?? state.status;
}
