import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "הרשמה" };

export default function RegisterPage() {
  return (
    <ComingSoon title="הרשמה" note="ההרשמה תיפתח בקרוב." />
  );
}
