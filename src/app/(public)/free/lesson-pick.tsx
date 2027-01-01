"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { pickTrialLesson } from "./actions";

const action = "inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em] aria-disabled:text-muted";

/** The end of a lesson row: a link once the lesson is open, else a pick that asks for a second press (it is permanent). */
export function LessonPick({ lessonId, title, href, open }: { lessonId: string; title: string; href: string; open: boolean }) {
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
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
    if (!armed) return setArmed(true);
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
