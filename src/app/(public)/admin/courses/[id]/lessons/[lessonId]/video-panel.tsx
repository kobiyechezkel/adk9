"use client";

import type { VideoStatus } from "@/lib/mux";

export type VideoPanelProps = {
  lessonId: string;
  lessonTitle: string;
  current: { id: string } | null;
  latest: { id: string; status: VideoStatus; error: string | null; createdAt: string } | null;
  playbackUrl: string | null;
  notice: string | null;
};

/** shortcut: placeholder with the final props so the page (step 8) runs; step 10 builds the real panel with /impeccable. */
export function VideoPanel({ latest, playbackUrl, notice }: VideoPanelProps) {
  return (
    <div className="border-2 border-foreground p-6" aria-live="polite">
      <p className="font-bold">{latest ? `סטטוס: ${latest.status}` : "אין סרטון לשיעור הזה"}</p>
      {latest?.error && <p className="mt-2">{latest.error}</p>}
      {playbackUrl && <p className="mt-2">יש סרטון פעיל.</p>}
      {notice && <p className="mt-2" role="status">{notice}</p>}
    </div>
  );
}
