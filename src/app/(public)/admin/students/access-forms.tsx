"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { Field, FieldError, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import type { AdminFormState } from "@/lib/auth/admin-action";
import { grantAccess, revokeAccess } from "./actions";
import { DEFAULT_MONTHS } from "./students";

/** "Open a course for a student": registered email, course, months (24 by default). */
export function GrantForm({ courses }: { courses: { id: string; title: string; status: string }[] }) {
  const [state, formAction] = useActionState<AdminFormState, FormData>(grantAccess, { ok: false });
  const formRef = useFocusFirstInvalid(state);
  const courseId = useId();
  const courseError = state.fieldErrors?.courseId;
  // A successful grant clears the form (new key), an error keeps what was typed.
  const formKey = state.ok ? state.message : "form";

  return (
    <form
      key={formKey}
      ref={formRef}
      action={formAction}
      noValidate
      aria-labelledby="grant-title"
      className="space-y-6 border-2 border-foreground bg-background p-5 sm:p-6"
    >
      <h2 id="grant-title" className="text-xl font-bold">
        פתיחת קורס לתלמיד
      </h2>
      {state.message && <FormMessage tone={state.ok ? "notice" : "error"}>{state.message}</FormMessage>}
      <Field
        label="המייל של התלמיד"
        name="email"
        type="email"
        defaultValue={state.ok ? "" : state.values?.email}
        error={state.fieldErrors?.email}
        hint="המייל שאיתו התלמיד נרשם לאתר"
      />
      <div>
        <label htmlFor={courseId} className="block text-[1.0625rem] font-semibold">
          קורס
        </label>
        <select
          id={courseId}
          name="courseId"
          required
          defaultValue={state.ok ? "" : (state.values?.courseId ?? "")}
          aria-invalid={courseError ? true : undefined}
          aria-describedby={courseError ? `${courseId}-error` : undefined}
          className="mt-1 block min-h-12 w-full rounded-none border-0 border-b-2 border-muted bg-transparent text-lg transition-colors focus:border-foreground aria-[invalid=true]:border-brand"
        >
          <option value="" disabled>
            בחרו קורס
          </option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.status === "published" ? c.title : `${c.title} (טיוטה)`}
            </option>
          ))}
        </select>
        <p className="mt-1 text-sm text-muted">קורס בטיוטה נפתח לתלמיד, אבל יוצג לו רק אחרי שיפורסם.</p>
        {courseError && <FieldError id={`${courseId}-error`}>{courseError}</FieldError>}
      </div>
      <Field
        label="חודשי גישה"
        name="months"
        inputMode="decimal"
        dir="ltr"
        defaultValue={state.ok ? String(DEFAULT_MONTHS) : (state.values?.months ?? String(DEFAULT_MONTHS))}
        error={state.fieldErrors?.months}
        maxLength={2}
      />
      <SubmitButton>פתיחת הקורס</SubmitButton>
    </form>
  );
}

/** A confirming press this soon after the last one is a double click or a held key (same rule as /free). */
const CONFIRM_AFTER_MS = 600;

/** Ends one active grant now, after a second press to confirm. */
export function RevokeButton({ id, label }: { id: string; label: string }) {
  const [armed, setArmed] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const lastPress = useRef(0);

  function press() {
    if (pending) return;
    const sinceLast = Date.now() - lastPress.current;
    lastPress.current = Date.now();
    if (!armed) return setArmed(true);
    if (sinceLast < CONFIRM_AFTER_MS) return;
    setFailed(null);
    startTransition(async () => {
      const result = await revokeAccess(id).catch(() => ({ ok: false as const, message: "אין חיבור כרגע. נסו שוב." }));
      if (!result.ok) setFailed(result.message);
      setArmed(false);
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={press}
        // Enter clicks a button on every key repeat; a slow OS repeat would pass the time check, so only a fresh press counts.
        onKeyDown={(e) => {
          if (e.repeat && e.key === "Enter") e.preventDefault();
        }}
        onBlur={() => setArmed(false)}
        aria-disabled={pending || undefined}
        aria-label={armed ? `לאשר ביטול גישה: ${label}` : `ביטול גישה: ${label}`}
        className="inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em] aria-disabled:text-muted"
      >
        {pending ? "מבטל…" : armed ? "ללחוץ שוב לאישור" : "ביטול גישה"}
      </button>
      {failed && (
        <p role="alert" className="text-sm font-bold text-brand">
          {failed}
        </p>
      )}
    </div>
  );
}
