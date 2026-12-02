import type { VideoStatus } from "@/lib/mux";

export type PanelState = "none" | "uploading" | "processing" | "ready" | "failed" | "replacing";

/**
 * Which of the six panel states to show. First match wins:
 * uploading, latest failed, latest pending with a live video (replacing), latest pending without one (processing),
 * a live video (ready, even when it isn't the latest attempt), otherwise none.
 */
export function panelState(
  current: { id: string } | null,
  latest: { status: VideoStatus } | null,
  uploading: boolean,
): PanelState {
  if (uploading) return "uploading";
  if (latest?.status === "failed") return "failed";
  if (latest?.status === "pending") return current ? "replacing" : "processing";
  if (current) return "ready";
  return "none";
}
