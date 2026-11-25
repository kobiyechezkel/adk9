import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "מדיניות פרטיות" };

export default function PrivacyPage() {
  return (
    <ComingSoon title="מדיניות פרטיות" note="נוסח המדיניות יפורסם לאחר אישורו." />
  );
}
