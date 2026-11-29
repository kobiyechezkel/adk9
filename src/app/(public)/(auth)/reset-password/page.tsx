import type { Metadata } from "next";
import { SwitchLinkView } from "@/components/auth/form-parts";
import { AuthFoot, AuthHeading } from "../auth-heading";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "סיסמה חדשה" };

export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading title="סיסמה חדשה">בוחרים סיסמה חדשה ונכנסים ישר לחשבון.</AuthHeading>
      <ResetForm />
      <AuthFoot>
        <span>הקישור לא עבד?</span>
        <SwitchLinkView href="/forgot-password">לבקשת קישור חדש</SwitchLinkView>
      </AuthFoot>
    </>
  );
}
