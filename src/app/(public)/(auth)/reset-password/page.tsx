import type { Metadata } from "next";
import { Suspense } from "react";
import { FormMessage, SwitchLinkView } from "@/components/auth/form-parts";
import { ArrowLink } from "@/components/ui/arrow-link";
import { getCurrentUser } from "@/lib/auth/session";
import { AuthFoot, AuthHeading } from "../auth-heading";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "סיסמה חדשה" };

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading title="סיסמה חדשה">בוחרים סיסמה חדשה ונכנסים ישר לחשבון.</AuthHeading>
      <Suspense fallback={<p className="mt-7 text-lg text-muted">רגע…</p>}>
        <ResetGate />
      </Suspense>
    </>
  );
}

/**
 * The reset link signs the visitor in for this one step. Without that session the form could only fail
 * after both passwords are typed, so say so first and offer a new link.
 */
async function ResetGate() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="mt-7 space-y-5">
        <FormMessage tone="error">הקישור לאיפוס הסיסמה פג או שכבר השתמשו בו, אז אי אפשר לבחור כאן סיסמה חדשה.</FormMessage>
        <ArrowLink href="/forgot-password">לבקשת קישור חדש</ArrowLink>
      </div>
    );
  }
  return (
    <>
      <ResetForm />
      <AuthFoot>
        <span>הקישור לא עבד?</span>
        <SwitchLinkView href="/forgot-password">לבקשת קישור חדש</SwitchLinkView>
      </AuthFoot>
    </>
  );
}
