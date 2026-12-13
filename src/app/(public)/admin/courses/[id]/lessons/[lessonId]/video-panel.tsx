"use client";

import type { UpChunk } from "@mux/upchunk";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { LessonPlayer } from "@/components/lesson-player";
import { buttonClasses } from "@/components/ui/button-link";
import type { VideoStatus } from "@/lib/mux";
import { checkVideoFile } from "@/lib/video-upload";
import { createVideoUpload, markUploadFailed, refreshVideoStatus } from "./actions";
import { panelState, type PanelState } from "./panel-state";

export type VideoPanelProps = {
  lessonId: string;
  lessonTitle: string;
  current: { id: string } | null;
  latest: { id: string; status: VideoStatus; error: string | null; createdAt: string } | null;
  playbackUrl: string | null;
  notice: string | null;
};

/** `sending` is false while the upload URL is being created, true once UpChunk runs. */
type Upload = { percent: number; paused: boolean; offline: boolean; sending: boolean };

const UPLOAD_FAILED = "ההעלאה נכשלה, נסה שוב";
const CANT_START = "לא ניתן להתחיל העלאה כעת";

/** Status line per state: the headline Kobi reads first, and the line under it. */
function statusCopy(state: PanelState, props: VideoPanelProps, upload: Upload | null): { title: string; detail: ReactNode } {
  switch (state) {
    case "none":
      return { title: "אין עדיין סרטון", detail: "אפשר לפרסם את השיעור גם בלי סרטון. התלמידים יראו אותו בלי וידאו." };
    case "uploading":
      return {
        title: "מעלה סרטון",
        detail: upload?.offline
          ? "אין חיבור. ההעלאה תמשיך כשהחיבור יחזור."
          : upload?.paused
            ? "ההעלאה מושהית."
            : "אם החיבור נקטע, ההעלאה תמשיך כשהוא יחזור.",
      };
    case "processing":
      // Pending also covers an upload that never arrived, so this doesn't claim the file got through.
      return { title: "מעבד", detail: "הסרטון בעיבוד. בדרך כלל זה לוקח כמה דקות. אם ההעלאה נקטעה, אפשר להעלות שוב." };
    case "ready":
      return { title: props.playbackUrl ? "הסרטון מוצג בשיעור" : "יש סרטון לשיעור", detail: null };
    case "replacing":
      return { title: "סרטון חדש בעיבוד", detail: "עד שהוא יהיה מוכן, התלמידים רואים את הסרטון הנוכחי." };
    case "failed":
      return {
        title: "הסרטון לא עלה",
        detail: (
          <>
            {/* Mux's reason may be English: isolate it so it doesn't scramble the Hebrew around it. */}
            <bdi className="block">{props.latest?.error ?? "ההעלאה לא הושלמה"}</bdi>
            {props.current && <span className="block">הסרטון הקודם עדיין מוצג בשיעור.</span>}
          </>
        ),
      };
  }
}

export function VideoPanel(props: VideoPanelProps) {
  const { lessonId, lessonTitle, current, latest, playbackUrl, notice } = props;
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const statusLine = useRef<HTMLParagraphElement>(null);
  const chunk = useRef<UpChunk | null>(null);
  // Bumped each time the page is hidden or left. An upload still being set up compares it after each await,
  // so leaving and coming back during setup still counts as leaving.
  const generation = useRef(0);
  /** The attempt being uploaded, so leaving the page can record it as failed. */
  const inFlight = useRef<string | null>(null);
  /** UpChunk's raw progress. It counts bytes still on the wire, so only 100 means every byte left the browser. */
  const percent = useRef(0);
  const visible = useRef(true);
  /** Leaving interrupted an upload: on return, re-read the server's view of it. */
  const interrupted = useRef(false);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();

  const state = panelState(current, latest, upload !== null);
  const { title, detail } = statusCopy(state, props, upload);
  const showPlayer = playbackUrl !== null && (state === "ready" || state === "replacing" || state === "failed");

  // The button that was pressed often disappears with the state change; give focus a place to land.
  // Not on first load: the panel now sits below the lesson form, and focusing it would scroll the page to it.
  const shownState = useRef(state);
  useEffect(() => {
    if (shownState.current === state) return;
    shownState.current = state;
    if (document.activeElement === document.body) statusLine.current?.focus();
  }, [state]);

  // Keep the phone awake while uploading, where the browser allows it. The browser drops the lock whenever
  // the tab is hidden, so it is requested again on return. Released on finish, error and unmount.
  const uploading = upload !== null;
  useEffect(() => {
    if (!uploading || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const acquire = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(
        (l) => (done ? void l.release() : (lock = l)),
        () => {},
      );
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [uploading]);

  // Next hides a page you leave (Activity) instead of unmounting it, so state survives: without this reset,
  // coming back would show "uploading" with dead controls. Layout effect: runs before the page is hidden.
  useLayoutEffect(() => {
    visible.current = true;
    if (interrupted.current) {
      interrupted.current = false;
      router.refresh();
    }
    return () => {
      visible.current = false;
      generation.current += 1;
      const id = inFlight.current;
      chunk.current?.abort();
      chunk.current = null;
      inFlight.current = null;
      if (id) {
        interrupted.current = true;
        // Once every byte has been sent Mux may already have the whole file, and a failed row is final:
        // leave it pending for the page-load check to settle. (99.999: float error on a full sum.)
        if (percent.current < 99.999) void markUploadFailed(id).catch(() => {});
      }
      setUpload(null);
    };
  }, [router]);

  /** Left the page while this upload was starting: record the attempt failed, quietly, since leaving was on purpose. */
  function abandon(videoId: string) {
    void markUploadFailed(videoId).catch(() => {}).then(afterLeaving);
  }

  /** Re-read the server's view of an attempt the user left: now if back already, else on return. */
  function afterLeaving() {
    if (visible.current) router.refresh();
    else interrupted.current = true;
  }

  function pickFile() {
    setError(null);
    setInfo(null);
    fileInput.current?.click();
  }

  async function startUpload(file: File) {
    const check = checkVideoFile(file);
    if (!check.ok) return setError(check.message);

    setError(null);
    setInfo(null);
    const gen = generation.current;
    const left = () => generation.current !== gen;
    percent.current = 0;
    setUpload({ percent: 0, paused: false, offline: false, sending: false });
    // A rejected action (lost signal, server down) must not leave the panel stuck on "uploading".
    const started = await createVideoUpload(lessonId, { name: file.name, size: file.size, type: file.type }).catch(
      () => ({ ok: false as const, message: CANT_START }),
    );
    if (left()) return started.ok ? abandon(started.videoId) : undefined;
    if (!started.ok) {
      setUpload(null);
      return setError(started.message);
    }

    let createUpload: typeof import("@mux/upchunk").createUpload;
    try {
      ({ createUpload } = await import("@mux/upchunk"));
    } catch {
      if (left()) return abandon(started.videoId);
      // The pending row would otherwise wait 24 h for Mux to time the upload out.
      void markUploadFailed(started.videoId).catch(() => {});
      setUpload(null);
      setError(UPLOAD_FAILED);
      router.refresh();
      return;
    }
    if (left()) return abandon(started.videoId);
    // 30 attempts 5 s apart: about 2.5 minutes of lost signal is retried before the upload gives up.
    const up = createUpload({ endpoint: started.uploadUrl, file, attempts: 30, delayBeforeAttempt: 5 });
    chunk.current = up;
    inFlight.current = started.videoId;
    setUpload((u) => u && { ...u, sending: true });
    up.on("progress", (e) => {
      percent.current = e.detail as number;
      const p = Math.floor(percent.current);
      setUpload((u) => u && { ...u, percent: p, offline: false });
    });
    up.on("offline", () => setUpload((u) => u && { ...u, offline: true }));
    up.on("online", () => setUpload((u) => u && { ...u, offline: false }));
    up.on("success", () => {
      chunk.current = null;
      inFlight.current = null;
      setUpload(null);
      // The server page re-renders with the new attempt, shown as processing until Mux finishes.
      router.refresh();
    });
    up.on("error", async () => {
      chunk.current = null;
      inFlight.current = null;
      // Record the attempt as failed, so the panel offers "upload again" rather than waiting on it.
      // Offline, this rejects too; the row stays pending and the page-load refresh settles it later.
      await markUploadFailed(started.videoId).catch(() => {});
      // Left while recording it: a newer upload may own the panel now, so leave its state alone.
      if (left()) return afterLeaving();
      setUpload(null);
      setError(UPLOAD_FAILED);
      router.refresh();
    });
  }

  function togglePause() {
    const up = chunk.current;
    if (!up) return;
    if (up.paused) up.resume();
    else up.pause();
    setUpload((u) => u && { ...u, paused: up.paused });
  }

  function refresh() {
    if (!latest) return;
    setError(null);
    setInfo(null);
    startRefresh(async () => {
      const result = await refreshVideoStatus(latest.id);
      if (!result.ok) setError(result.message);
      else if (result.status === "pending") setInfo("עדיין בעיבוד. נבדק עכשיו.");
    });
  }

  const failed = state === "failed";

  return (
    <section aria-labelledby="video-panel-title" className="border-2 border-foreground p-5 sm:p-6">
      <h2 id="video-panel-title" className="sr-only">
        סרטון השיעור
      </h2>

      <div aria-live="polite">
        <p
          ref={statusLine}
          tabIndex={-1}
          className={`flex items-center gap-2.5 text-xl font-bold ${failed ? "text-brand" : ""}`}
        >
          <StatusDot state={state} />
          {title}
        </p>
        {detail && <p className={`mt-1.5 leading-relaxed ${failed ? "text-brand" : "text-muted"}`}>{detail}</p>}
        {info && <p className="mt-1.5 font-bold">{info}</p>}
      </div>

      <div className="mt-5">
        {upload ? (
          <UploadProgress percent={upload.percent} />
        ) : showPlayer ? (
          <LessonPlayer src={playbackUrl} title={lessonTitle} />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center bg-surface p-4 outline-1 -outline-offset-8 outline-line">
            <p className="text-center text-muted">{current ? "התצוגה המקדימה לא זמינה" : "כאן יוצג הסרטון"}</p>
          </div>
        )}
      </div>

      {(notice || error) && (
        <div className="mt-4 space-y-3">
          {notice && (
            <p role="status" className="border-2 border-foreground p-3">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="border-2 border-brand p-3 font-bold text-brand">
              {error}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        {state === "none" && (
          <button type="button" onClick={pickFile} className={buttonClasses("primary", "md", "w-full sm:w-auto")}>
            העלאת סרטון
          </button>
        )}
        {state === "failed" && (
          <button type="button" onClick={pickFile} className={buttonClasses("primary", "md", "w-full sm:w-auto")}>
            העלאה מחדש
          </button>
        )}
        {(state === "processing" || state === "replacing") && (
          <>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className={buttonClasses("primary", "md", "w-full disabled:opacity-60 sm:w-auto")}
            >
              {refreshing ? "בודק…" : "רענון סטטוס"}
            </button>
            <TextButton onClick={pickFile}>העלאה מחדש</TextButton>
          </>
        )}
        {state === "ready" && (
          <button type="button" onClick={pickFile} className={buttonClasses("secondary", "md")}>
            החלפת סרטון
          </button>
        )}
        {state === "uploading" && (
          <>
            <button
              type="button"
              onClick={togglePause}
              disabled={!upload?.sending}
              className={buttonClasses("secondary", "md", "disabled:opacity-60")}
            >
              {upload?.paused ? "המשך העלאה" : "השהיית העלאה"}
            </button>
            <p className="basis-full text-sm text-muted">השאר את המסך פתוח עד שההעלאה תסתיים.</p>
          </>
        )}
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="video/mp4,video/quicktime"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void startUpload(file);
        }}
      />
    </section>
  );
}

function StatusDot({ state }: { state: PanelState }) {
  const tone = state === "failed" ? "bg-brand" : state === "none" ? "border-2 border-muted" : "bg-foreground";
  return <span aria-hidden="true" className={`inline-block size-3 shrink-0 rounded-full ${tone}`} />;
}

/** The percentage in display type over a 2px ink rule that fills toward the end of the reading line. */
function UploadProgress({ percent }: { percent: number }) {
  return (
    <div className="flex aspect-video w-full flex-col justify-center bg-surface px-5">
      <p className="font-display text-[4.5rem] leading-[0.92] tabular-nums" aria-hidden="true">
        {percent}%
      </p>
      <div
        role="progressbar"
        aria-label="התקדמות ההעלאה"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-3 h-0.5 w-full bg-line"
      >
        <div className="h-full bg-foreground transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** A secondary path set as text: bold, underlined, logo red, with the chevron pointing to the reading end. */
function TextButton({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex min-h-11 items-center gap-1.5 font-bold text-brand underline decoration-2 underline-offset-[0.2em]"
    >
      {children}
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 transition-transform group-hover:-translate-x-0.5">
        <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}
