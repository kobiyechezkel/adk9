"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import { buttonClasses } from "@/components/ui/button-link";
import type { AdminFormState } from "@/lib/auth/admin-action";

/**
 * "New course" / "new lesson": one button that opens a title (and, for a course, slug) form inline, so the page stays
 * simple until Kobi actually adds something. The action creates a draft and opens its editor.
 */
export function NewItemForm({
  action,
  heading,
  submit,
  opener,
  withSlug = true,
}: {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  heading: string;
  submit: string;
  /** The label of the button that opens the form. */
  opener: string;
  /** Courses ask for their public address; lessons get one automatically. */
  withSlug?: boolean;
}) {
  const [state, formAction] = useActionState(action, { ok: false });
  const formRef = useFocusFirstInvalid(state);
  const [open, setOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // Opening moves focus to the first field; closing returns it to the button.
  useEffect(() => {
    if (open) formRef.current?.querySelector<HTMLElement>("input")?.focus();
    else if (wasOpen.current) openButton.current?.focus();
    wasOpen.current = open;
  }, [open, formRef]);

  if (!open)
    return (
      <button ref={openButton} type="button" onClick={() => setOpen(true)} className={buttonClasses("secondary", "md", "mt-8")}>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5">
          <path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        {opener}
      </button>
    );

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      aria-labelledby="new-item-title"
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="mt-8 space-y-6 border-2 border-foreground bg-background p-5 sm:p-6"
    >
      <h3 id="new-item-title" className="text-xl font-bold">
        {heading}
      </h3>
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}
      <Field label="כותרת" name="title" defaultValue={state.values?.title} error={state.fieldErrors?.title} maxLength={120} />
      {withSlug && (
        <Field
          label="כתובת באתר"
          name="slug"
          dir="ltr"
          defaultValue={state.values?.slug}
          error={state.fieldErrors?.slug}
          hint="אותיות באנגלית, ספרות ומקפים, למשל puppy-training"
        />
      )}
      <SubmitButton>{submit}</SubmitButton>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-[0.2em]"
      >
        ביטול
      </button>
    </form>
  );
}
