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

/**
 * Syncs several pending attempts at once (apply_video_status locks the lesson row, so they serialize safely).
 * Logs each failed check instead of throwing. `changed`: some attempt reached ready or failed.
 * `failedIds`: the attempts whose check threw.
 */
export async function syncPendingVideos(
  videos: { id: string; upload_id: string }[],
  signal: AbortSignal,
): Promise<{ changed: boolean; failedIds: string[] }> {
  const results = await Promise.allSettled(videos.map((video) => syncVideoStatus(video, signal)));
  let changed = false;
  const failedIds: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") changed ||= r.value !== "pending";
    else {
      failedIds.push(videos[i].id);
      console.error(JSON.stringify({ at: "syncPendingVideos", videoId: videos[i].id, error: String(r.reason) }));
    }
  });
  return { changed, failedIds };
}
