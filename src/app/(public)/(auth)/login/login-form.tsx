"use client";

import { Suspense, useActionState } from "react";
import { Field, FormMessage, NextInput, QueryNotice, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import { ArrowLink } from "@/components/ui/arrow-link";
import { signIn, type AuthFormState } from "../actions";

export function LoginForm() {
  const [state, action] = useActionState(signIn, {} as AuthFormState);
  const formRef = useFocusFirstInvalid(state);
  return (
    <form ref={formRef} action={action} noValidate className="mt-7 space-y-6">
      <Suspense fallback={null}>
        <NextInput />
        <QueryNotice />
      </Suspense>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="אימייל" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      <div>
        <Field label="סיסמה" name="password" type="password" autoComplete="current-password" error={state.fieldErrors?.password} />
        <div className="mt-1">
          <ArrowLink href="/forgot-password">שכחתי סיסמה</ArrowLink>
        </div>
      </div>
      <SubmitButton>להתחברות</SubmitButton>
    </form>
  );
}
