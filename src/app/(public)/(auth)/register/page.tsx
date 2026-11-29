import type { Metadata } from "next";
import { Suspense } from "react";
import { SwitchLink, SwitchLinkView } from "@/components/auth/form-parts";
import { AuthFoot, AuthHeading } from "../auth-heading";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "הרשמה" };

export default function RegisterPage() {
  return (
    <>
      <AuthHeading title="הרשמה">חשבון אחד לכל הקורסים, כולל 5 שיעורים לנסות חינם.</AuthHeading>
      <RegisterForm />
      <AuthFoot>
        <span>כבר יש לך חשבון?</span>
        <Suspense fallback={<SwitchLinkView href="/login">להתחברות</SwitchLinkView>}>
          <SwitchLink href="/login">להתחברות</SwitchLink>
        </Suspense>
      </AuthFoot>
    </>
  );
}
