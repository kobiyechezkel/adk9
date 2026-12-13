"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import type { AdminFormState } from "@/lib/auth/admin-action";

/** "New course" / "new lesson": title and slug, then the action opens the new draft's editor. */
export function NewItemForm({
  action,
  heading,
  submit,
}: {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  heading: string;
  submit: string;
}) {
  const [state, formAction] = useActionState(action, { ok: false });
  const formRef = useFocusFirstInvalid(state);
  return (
    <form ref={formRef} action={formAction} noValidate aria-labelledby="new-item-title" className="mt-10 space-y-6">
      <h2 id="new-item-title" className="font-display text-[2.75rem] leading-[0.92]">
        {heading}
      </h2>
      {state.message && <FormMessage tone="error">{state.message}</FormMessage>}
      <Field label="כותרת" name="title" defaultValue={state.values?.title} error={state.fieldErrors?.title} maxLength={120} />
      <Field
        label="כתובת באתר"
        name="slug"
        dir="ltr"
        defaultValue={state.values?.slug}
        error={state.fieldErrors?.slug}
        hint="אותיות באנגלית, ספרות ומקפים, למשל puppy-training"
      />
      <SubmitButton>{submit}</SubmitButton>
    </form>
  );
}
