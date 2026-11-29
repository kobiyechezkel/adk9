import type { Metadata } from "next";
import { SwitchLinkView } from "@/components/auth/form-parts";
import { AuthFoot, AuthHeading } from "../auth-heading";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "איפוס סיסמה" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="איפוס סיסמה">נשלח לאימייל שלך קישור לבחירת סיסמה חדשה.</AuthHeading>
      <ForgotForm />
      <AuthFoot>
        <span>נזכרת?</span>
        <SwitchLinkView href="/login">חזרה להתחברות</SwitchLinkView>
      </AuthFoot>
    </>
  );
}
