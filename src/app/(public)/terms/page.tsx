import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "תנאי שימוש" };

export default function TermsPage() {
  return (
    <ComingSoon title="תנאי שימוש" note="נוסח התנאים יפורסם לאחר אישורו." />
  );
}
