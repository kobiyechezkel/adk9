import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "התחברות" };

export default function LoginPage() {
  return (
    <ComingSoon title="התחברות" note="ההתחברות תיפתח בקרוב." />
  );
}
