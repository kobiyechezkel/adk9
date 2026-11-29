"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import { requestPasswordReset, type AuthFormState } from "../actions";

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordReset, {} as AuthFormState);
  const formRef = useFocusFirstInvalid(state);

  if (state.notice) {
    return (
      <div className="mt-7">
        <FormMessage tone="notice">{state.notice}</FormMessage>
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} noValidate className="mt-7 space-y-6">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="אימייל" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      <SubmitButton>לשליחת קישור</SubmitButton>
    </form>
  );
}
