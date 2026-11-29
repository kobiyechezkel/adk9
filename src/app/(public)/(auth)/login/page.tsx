import type { Metadata } from "next";
import { Suspense } from "react";
import { SwitchLink, SwitchLinkView } from "@/components/auth/form-parts";
import { AuthFoot, AuthHeading } from "../auth-heading";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "התחברות" };

export default function LoginPage() {
  return (
    <>
      <AuthHeading title="התחברות">נכנסים כדי להמשיך ללמוד מאיפה שעצרת.</AuthHeading>
      <LoginForm />
      <AuthFoot>
        <span>עוד אין לך חשבון?</span>
        <Suspense fallback={<SwitchLinkView href="/register">להרשמה</SwitchLinkView>}>
          <SwitchLink href="/register">להרשמה</SwitchLink>
        </Suspense>
      </AuthFoot>
    </>
  );
}
