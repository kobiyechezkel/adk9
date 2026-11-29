"use server";

import type { AuthError } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeReturnTo } from "@/lib/auth/return-to";
import {
  hasErrors,
  readField,
  validateNewPassword,
  validateSignIn,
  validateSignUp,
  type FieldErrors,
} from "@/lib/auth/validate";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthFormState = {
  error?: string;
  fieldErrors?: FieldErrors;
  notice?: string;
  values?: { email?: string; fullName?: string };
};

const NOT_CONNECTED = "ההתחברות עוד לא זמינה באתר. נסו שוב מאוחר יותר.";
const GENERIC = "משהו השתבש. נסו שוב בעוד רגע.";
const RATE_LIMITED = "היו יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.";

function messageFor(error: AuthError): string {
  if (error.status === 429 || error.code?.startsWith("over_")) return RATE_LIMITED;
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return "כבר יש חשבון עם האימייל הזה. אפשר להתחבר, או לאפס את הסיסמה אם שכחת אותה.";
    case "email_address_invalid":
      return "אי אפשר לשלוח מייל לכתובת הזו. כדאי לבדוק שהיא נכונה, או להירשם עם כתובת אחרת.";
    case "weak_password":
      return "הסיסמה חלשה מדי. כדאי לבחור סיסמה ארוכה יותר, עם אותיות ומספרים.";
    case "same_password":
      return "הסיסמה החדשה צריכה להיות שונה מהקודמת.";
    default:
      return GENERIC;
  }
}

/** Absolute site URL for links inside auth emails. */
async function siteUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

async function homeFor(userId: string, supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>): Promise<string> {
  const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  return data?.role === "admin" ? "/admin" : "/learn";
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = readField(formData, "email").trim();
  const password = readField(formData, "password");
  const values = { email };

  const fieldErrors = validateSignIn(email, password);
  if (hasErrors(fieldErrors)) return { fieldErrors, values };
  if (!isSupabaseConfigured()) return { error: NOT_CONNECTED, values };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // One message for an unknown email and a wrong password, so the form doesn't reveal who has an account.
    const rateLimited = error && (error.status === 429 || error.code?.startsWith("over_"));
    return { error: rateLimited ? RATE_LIMITED : "האימייל או הסיסמה לא נכונים.", values };
  }

  redirect(safeReturnTo(readField(formData, "next"), await homeFor(data.user.id, supabase)));
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const fullName = readField(formData, "fullName").trim();
  const email = readField(formData, "email").trim();
  const password = readField(formData, "password");
  const consent = formData.get("consent") === "on";
  const values = { email, fullName };

  const fieldErrors = validateSignUp({ fullName, email, password, consent });
  if (hasErrors(fieldErrors)) return { fieldErrors, values };
  if (!isSupabaseConfigured()) return { error: NOT_CONNECTED, values };

  const next = safeReturnTo(readField(formData, "next"), "/learn");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: messageFor(error), values };

  // Email confirmation off: the account is ready and signed in. On: they confirm from their inbox first.
  if (data.session) redirect(next);
  return { notice: `שלחנו מייל ל־${email}. לוחצים על הקישור שבו כדי להפעיל את החשבון.` };
}

export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = readField(formData, "email").trim();
  const fieldErrors = validateSignIn(email, "-");
  if (fieldErrors.email) return { fieldErrors: { email: fieldErrors.email }, values: { email } };
  if (!isSupabaseConfigured()) return { error: NOT_CONNECTED, values: { email } };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/callback?next=/reset-password`,
  });
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { error: RATE_LIMITED, values: { email } };

  // The same answer whether or not the email has an account.
  return { notice: "אם יש חשבון עם האימייל הזה, שלחנו אליו קישור לבחירת סיסמה חדשה. הקישור תקף לזמן מוגבל." };
}

export async function updatePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const password = readField(formData, "password");
  const confirm = readField(formData, "confirm");
  const fieldErrors = validateNewPassword(password, confirm);
  if (hasErrors(fieldErrors)) return { fieldErrors };
  if (!isSupabaseConfigured()) return { error: NOT_CONNECTED };

  const supabase = await createSupabaseServerClient();
  // getUser() asks the auth server, so an expired or already-used recovery session is caught here.
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "הקישור לאיפוס הסיסמה פג או שכבר השתמשו בו. אפשר לבקש קישור חדש." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: messageFor(error) };

  redirect(await homeFor(auth.user.id, supabase));
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
