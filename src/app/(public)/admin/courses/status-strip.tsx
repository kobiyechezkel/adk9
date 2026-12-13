"use client";

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button-link";
import { STATUS_ACTIONS, STATUS_LABEL, type ContentStatus } from "@/lib/content";

type Result = { ok: true } | { ok: false; message: string };

type Props = {
  status: ContentStatus;
  /** "הקורס" or "השיעור", for the lines that explain each status. */
  noun: string;
  setStatus: (to: ContentStatus) => Promise<Result>;
  /** The edit form below has unsaved changes: status changes wait until it is saved. */
  dirty: boolean;
  /** Why publishing is not possible right now (no price, a video still processing). */
  publishBlocked?: string | null;
  /** Asked before publishing, which Kobi may still confirm (a lesson without a video). */
  publishWarning?: string | null;
  /** Replaces the published line, for items whose visibility depends on something else (a lesson in a draft course). */
  publishedLine?: string;
  /** Replaces the archived line, for items with no purchases or progress to keep (articles). */
  archivedLine?: string;
  /** A link at the foot of the strip, such as the course preview. */
  children?: ReactNode;
};

const META: Record<ContentStatus, string> = {
  draft: "לא מוצג באתר. רק אתה רואה אותו.",
  published: "מוצג באתר לכל המבקרים.",
  archived: "הוסר מהאתר. הרכישות וההתקדמות של התלמידים נשמרות.",
};

/** A status in words behind the Video Panel dot: an ink fill when live, an ink ring otherwise. */
export function StatusDot({ status }: { status: ContentStatus }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-3 shrink-0 rounded-full ${status === "published" ? "bg-foreground" : "border-2 border-foreground"}`}
    />
  );
}

/**
 * The status notice at the top of an editor: where the item stands, then the next steps from the design §4
 * table. Archiving (and publishing with a warning) asks for confirmation in an inline panel.
 * Locked buttons use aria-disabled, not disabled, so they stay in the tab order and read out their reason.
 */
export function StatusStrip({ status, noun, setStatus, dirty, publishBlocked, publishWarning, publishedLine, archivedLine, children }: Props) {
  const id = useId();
  const [confirm, setConfirm] = useState<{ to: ContentStatus; text: string; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pressed, setPressed] = useState<ContentStatus | null>(null);
  const [pending, startTransition] = useTransition();
  const buttons = useRef(new Map<ContentStatus, HTMLButtonElement>());
  const refocus = useRef<ContentStatus | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const statusLine = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (confirm) panel.current?.focus();
  }, [confirm]);

  // The pressed button usually disappears with the new status; give focus a place to land (not on first load).
  const shownStatus = useRef(status);
  useEffect(() => {
    if (shownStatus.current === status) return;
    shownStatus.current = status;
    if (document.activeElement === document.body) statusLine.current?.focus();
  }, [status]);

  // The action buttons unmount while the panel is open; refocus the one that opened it once they are back.
  useEffect(() => {
    if (confirm || !refocus.current) return;
    buttons.current.get(refocus.current)?.focus();
    refocus.current = null;
  }, [confirm]);

  function closeConfirm() {
    if (confirm) refocus.current = confirm.to;
    setConfirm(null);
  }

  /** Unsaved edits, a request in flight, or a publish block: checked again on the confirm button, since the form can change while its panel is open. */
  function lockedFor(to: ContentStatus) {
    return dirty || pending || (to === "published" && status === "draft" && Boolean(publishBlocked));
  }

  function run(to: ContentStatus) {
    if (lockedFor(to)) return;
    // From the panel: if the change fails, focus returns to the button; if it succeeds, the status line takes it.
    if (confirm) refocus.current = to;
    setError(null);
    setConfirm(null);
    setPressed(to);
    startTransition(async () => {
      const result = await setStatus(to);
      if (!result.ok) setError(result.message);
    });
  }

  function press(to: ContentStatus) {
    if (to === "archived") setConfirm({ to, label: "להעביר לארכיון", text: `${noun} יוסר מהאתר. אפשר לשחזר אותו אחר כך כטיוטה.` });
    else if (to === "published" && publishWarning) setConfirm({ to, label: "לפרסם בכל זאת", text: publishWarning });
    else run(to);
  }

  const blockedReason = status === "draft" ? publishBlocked : null;

  return (
    <section aria-labelledby="status-title" className="border-2 border-foreground p-5 sm:p-6">
      <h2 id="status-title" className="sr-only">
        מצב הפרסום
      </h2>
      <div aria-live="polite">
        <p ref={statusLine} tabIndex={-1} className="flex items-center gap-2.5 text-xl font-bold">
          <StatusDot status={status} />
          {STATUS_LABEL[status]}
        </p>
        <p className="mt-1.5 leading-relaxed text-muted">
          {status === "published" && publishedLine
            ? publishedLine
            : status === "archived" && archivedLine
              ? archivedLine
              : `${noun} ${META[status]}`}
        </p>
      </div>

      {dirty && (
        <p id={`${id}-dirty`} role="status" className="mt-4 border-2 border-foreground p-3 font-semibold">
          יש שינויים שלא נשמרו. צריך לשמור אותם לפני שמשנים את מצב הפרסום.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 border-2 border-brand p-3 font-bold text-brand">
          {error}
        </p>
      )}

      {confirm ? (
        <div
          ref={panel}
          tabIndex={-1}
          role="group"
          aria-label="אישור"
          onKeyDown={(e) => {
            if (e.key === "Escape") closeConfirm();
          }}
          className="mt-5 border-2 border-brand p-4"
        >
          <p className="font-semibold leading-relaxed">{confirm.text}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              type="button"
              aria-disabled={lockedFor(confirm.to) || undefined}
              aria-describedby={dirty ? `${id}-dirty` : undefined}
              onClick={() => run(confirm.to)}
              className={buttonClasses("primary", "md", "aria-disabled:cursor-not-allowed aria-disabled:opacity-50")}
            >
              {confirm.label}
            </button>
            <button type="button" onClick={closeConfirm} className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-[0.2em]">
              ביטול
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          {STATUS_ACTIONS[status].map(({ to, label }) => {
            const blocked = to === "published" ? blockedReason : null;
            const locked = dirty || pending || Boolean(blocked);
            const reason = dirty ? `${id}-dirty` : blocked ? `${id}-blocked` : undefined;
            return (
              <button
                key={to}
                type="button"
                aria-disabled={locked || undefined}
                aria-describedby={reason}
                ref={(el) => {
                  if (el) buttons.current.set(to, el);
                  else buttons.current.delete(to);
                }}
                onClick={() => !locked && press(to)}
                className={
                  to === "archived"
                    ? "inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em] aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                    : buttonClasses(to === "published" ? "primary" : "secondary", "md", "aria-disabled:cursor-not-allowed aria-disabled:opacity-50")
                }
              >
                {pending && pressed === to ? "רגע…" : label}
              </button>
            );
          })}
          {blockedReason && (
            <p id={`${id}-blocked`} className="basis-full text-sm text-muted">
              {blockedReason}
            </p>
          )}
        </div>
      )}
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
