import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "התנסות חינם" };

export default function FreePage() {
  return (
    <ComingSoon title="התנסות חינם">
      <section id="lessons" aria-labelledby="lessons-title" className="mt-12">
        <h2 id="lessons-title" className="text-2xl font-bold">
          בחירת שיעורים
        </h2>
        <p className="mt-3 max-w-prose text-muted">בחירת חמישה שיעורים לניסיון תיפתח בקרוב.</p>
      </section>
    </ComingSoon>
  );
}
