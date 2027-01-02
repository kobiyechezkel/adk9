"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { pickTrialLesson } from "./actions";

const action = "inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em] aria-disabled:text-muted";

/** A confirming press this soon after the last one is a double click or a held key, not consent. */
const CONFIRM_AFTER_MS = 600;

/** The end of a lesson row: a link once the lesson is open, else a pick that asks for a second press (it is permanent). */
export function LessonPick({ lessonId, title, href, open }: { lessonId: string; title: string; href: string; open: boolean }) {
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const lastPress = useRef(0);
  const picked = useRef(false);
  const link = useRef<HTMLAnchorElement>(null);

  // The pressed button is replaced by the link, so keyboard focus moves with it.
  useEffect(() => {
    if (open && picked.current) link.current?.focus();
  }, [open]);

  if (open) {
    return (
      <Link ref={link} href={href} aria-label={`לצפייה: ${title}`} className={action}>
        לצפייה
      </Link>
    );
  }

  function press() {
    if (pending) return;
    const sinceLast = Date.now() - lastPress.current;
    lastPress.current = Date.now();
    if (!armed) return setArmed(true);
    if (sinceLast < CONFIRM_AFTER_MS) return;
    setError("");
    startTransition(async () => {
      const result = await pickTrialLesson(lessonId).catch(() => ({ ok: false as const, message: "אין חיבור כרגע. נסו שוב." }));
      picked.current = result.ok;
      if (!result.ok) setError(result.message);
      setArmed(false);
    });
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={press}
        // Enter clicks a button on every key repeat; a slow OS repeat would pass the time check, so only a fresh press counts.
        onKeyDown={(e) => {
          if (e.repeat && e.key === "Enter") e.preventDefault();
        }}
        onBlur={() => setArmed(false)}
        aria-disabled={pending || undefined}
        aria-label={armed ? `לאשר את הבחירה: ${title}` : `לבחירת השיעור: ${title}`}
        className={action}
      >
        {pending ? "פותחים…" : armed ? "ללחוץ שוב לאישור" : "לבחירה"}
      </button>
      {error && (
        <p role="alert" className="text-sm font-bold text-brand">
          {error}
        </p>
      )}
    </div>
  );
}
