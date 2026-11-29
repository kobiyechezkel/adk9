"use client";

import Link from "next/link";
import { Suspense, useActionState } from "react";
import { Field, FormMessage, NextInput, QueryNotice, SubmitButton } from "@/components/auth/form-parts";
import { signIn, type AuthFormState } from "../actions";

export function LoginForm() {
  const [state, action] = useActionState(signIn, {} as AuthFormState);
  return (
    <form action={action} noValidate className="mt-7 space-y-6">
      <Suspense fallback={null}>
        <NextInput />
        <QueryNotice />
      </Suspense>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="אימייל" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      <div>
        <Field label="סיסמה" name="password" type="password" autoComplete="current-password" error={state.fieldErrors?.password} />
        <Link href="/forgot-password" className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-muted underline decoration-1 hover:text-foreground">
          שכחתי סיסמה
        </Link>
      </div>
      <SubmitButton>להתחברות</SubmitButton>
    </form>
  );
}
