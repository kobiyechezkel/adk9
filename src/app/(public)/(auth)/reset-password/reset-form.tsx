"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import { updatePassword, type AuthFormState } from "../actions";

export function ResetForm() {
  const [state, action] = useActionState(updatePassword, {} as AuthFormState);
  const formRef = useFocusFirstInvalid(state);
  return (
    <form ref={formRef} action={action} noValidate className="mt-7 space-y-6">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field
        label="סיסמה חדשה"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="לפחות 8 תווים"
        error={state.fieldErrors?.password}
      />
      <Field label="שוב את הסיסמה החדשה" name="confirm" type="password" autoComplete="new-password" error={state.fieldErrors?.confirm} />
      <SubmitButton>לשמירת הסיסמה</SubmitButton>
    </form>
  );
}
