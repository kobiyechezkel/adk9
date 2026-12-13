"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLink } from "@/components/ui/arrow-link";
import { buttonClasses } from "@/components/ui/button-link";

type FieldProps = {
  label: string;
  name: string;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  defaultValue?: string;
  error?: string;
  hint?: string;
  /** Defaults to true, as every auth field is. */
  required?: boolean;
  /** A <textarea> with the same label, hint and error wiring. */
  multiline?: boolean;
  /** Textarea height in lines (default 8). */
  rows?: number;
  /** For Latin-only values in a Hebrew form, such as a slug. */
  dir?: "ltr";
  inputMode?: "decimal";
  maxLength?: number;
};

/** A label above an input that sits on a 2px rule, like a line on a printed form (secondary ink at rest: 7:1, ink on focus). */
export function Field({
  label,
  name,
  type = "text",
  autoComplete,
  defaultValue,
  error,
  hint,
  required = true,
  multiline,
  rows = 8,
  dir,
  inputMode,
  maxLength,
}: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  // While an error shows it replaces the hint, so the field does not repeat itself.
  const showHint = Boolean(hint) && !error;
  const describedBy = [showHint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-[1.0625rem] font-semibold">
        {label}
      </label>
      <div className="relative mt-1">
        {multiline ? (
          // A long text needs a visible box to type into; the same 2px ink states as the ruled input.
          <textarea
            id={id}
            name={name}
            defaultValue={defaultValue}
            required={required}
            maxLength={maxLength}
            rows={rows}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="block w-full resize-y rounded-none border-2 border-muted bg-transparent px-3 py-2 text-lg leading-relaxed transition-colors focus:border-foreground aria-[invalid=true]:border-brand"
          />
        ) : (
          <input
            id={id}
            name={name}
            type={isPassword && shown ? "text" : type}
            autoComplete={autoComplete}
            defaultValue={defaultValue}
            required={required}
            maxLength={maxLength}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            dir={type === "email" ? "ltr" : dir}
            inputMode={type === "email" ? "email" : inputMode}
            spellCheck={false}
            className={`block min-h-12 w-full rounded-none border-0 border-b-2 border-muted bg-transparent px-0 text-lg transition-colors focus:border-foreground aria-[invalid=true]:border-brand ${
              type === "email" || dir === "ltr" ? "text-end" : ""
            } ${isPassword ? "pe-20" : ""}`}
          />
        )}
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-pressed={shown}
            aria-label={shown ? "הסתרת הסיסמה" : "הצגת הסיסמה"}
            className="absolute end-0 top-0 min-h-12 px-2 text-sm font-bold text-muted underline decoration-1 hover:text-foreground"
          >
            {shown ? "הסתרה" : "הצגה"}
          </button>
        )}
      </div>
      {showHint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-brand">
      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0">
        <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M10 5.5v5.5M10 13.5v1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {children}
    </p>
  );
}

/** The one action on the sheet. Disabled while the request runs, which also stops double submits. */
/**
 * The one action on the sheet. While the request runs it stays focusable (aria-disabled, not disabled,
 * which would drop keyboard focus to <body>) and swallows repeat presses, so nothing submits twice.
 */
export function SubmitButton({ children }: { children: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-disabled={pending || undefined}
      onClick={(e) => {
        if (pending) e.preventDefault();
      }}
      className={buttonClasses("primary", "md", "w-full aria-disabled:cursor-wait aria-disabled:opacity-70")}
    >
      {pending ? "רגע…" : children}
    </button>
  );
}

/**
 * After a failed submit, move focus to the first invalid field so keyboard users land on it and
 * screen readers read its error (through aria-describedby). Runs once per action result.
 */
export function useFocusFirstInvalid(result: unknown) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [result]);
  return formRef;
}

/** A message for the whole form: an error with a reason, or a confirmation. Never colour alone. */
export function FormMessage({ tone, children }: { tone: "error" | "notice"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`border-2 px-4 py-3 font-semibold leading-snug ${tone === "error" ? "border-brand text-brand" : "border-foreground text-foreground"}`}
    >
      {children}
    </p>
  );
}

/** Carries `?next=` from the URL into the form. Render inside <Suspense>. */
export function NextInput() {
  const next = useSearchParams().get("next");
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

/** Explains why the visitor was sent back here (an expired or used email link). Render inside <Suspense>. */
export function QueryNotice() {
  const error = useSearchParams().get("error");
  if (error !== "link") return null;
  return <FormMessage tone="error">הקישור כבר לא תקף, כנראה כי פג תוקפו או שכבר השתמשו בו. אפשר לנסות שוב.</FormMessage>;
}

/** Link to the sibling auth page that keeps `?next=`, so switching from login to register loses nothing. */
export function SwitchLink({ href, children }: { href: string; children: string }) {
  const next = useSearchParams().get("next");
  return <SwitchLinkView href={next ? `${href}?next=${encodeURIComponent(next)}` : href}>{children}</SwitchLinkView>;
}

export function SwitchLinkView({ href, children }: { href: string; children: string }) {
  return <ArrowLink href={href}>{children}</ArrowLink>;
}
