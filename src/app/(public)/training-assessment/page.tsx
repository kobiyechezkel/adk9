import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "בדיקת התאמה לאילוף" };

export default function TrainingAssessmentPage() {
  return (
    <ComingSoon title="בדיקת התאמה לאילוף" note="הטופס ייפתח בקרוב." />
  );
}
