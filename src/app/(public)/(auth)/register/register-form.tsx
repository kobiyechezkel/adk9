"use client";

import Link from "next/link";
import { Suspense, useActionState, useId } from "react";
import { Field, FieldError, FormMessage, NextInput, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import { signUp, type AuthFormState } from "../actions";

export function RegisterForm() {
  const [state, action] = useActionState(signUp, {} as AuthFormState);
  const formRef = useFocusFirstInvalid(state);
  const consentId = useId();

  if (state.notice) {
    return (
      <div className="mt-7">
        <FormMessage tone="notice">{state.notice}</FormMessage>
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} noValidate className="mt-7 space-y-6">
      <Suspense fallback={null}>
        <NextInput />
      </Suspense>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="שם מלא" name="fullName" autoComplete="name" defaultValue={state.values?.fullName} error={state.fieldErrors?.fullName} />
      <Field label="אימייל" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      <Field
        label="סיסמה"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="לפחות 8 תווים"
        error={state.fieldErrors?.password}
      />
      <div>
        <label htmlFor={consentId} className="flex min-h-11 cursor-pointer items-start gap-3 py-1 leading-snug">
          <input
            id={consentId}
            name="consent"
            type="checkbox"
            required
            aria-invalid={state.fieldErrors?.consent ? true : undefined}
            aria-describedby={state.fieldErrors?.consent ? `${consentId}-error` : undefined}
            className="mt-0.5 size-5 shrink-0 accent-brand"
          />
          <span>
            קראתי ואני מסכים/ה ל
            <Link href="/terms" target="_blank" rel="noopener" className="font-bold text-brand underline">
              תנאי השימוש
            </Link>{" "}
            ול
            <Link href="/privacy" target="_blank" rel="noopener" className="font-bold text-brand underline">
              מדיניות הפרטיות
            </Link>
            .
          </span>
        </label>
        {state.fieldErrors?.consent && <FieldError id={`${consentId}-error`}>{state.fieldErrors.consent}</FieldError>}
      </div>
      <SubmitButton>ליצירת החשבון</SubmitButton>
    </form>
  );
}
