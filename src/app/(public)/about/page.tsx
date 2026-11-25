import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "אודות" };

export default function AboutPage() {
  return (
    <ComingSoon title="אודות">
      <section id="method" aria-labelledby="method-title" className="mt-12">
        <h2 id="method-title" className="text-2xl font-bold">
          השיטה
        </h2>
        <p className="mt-3 max-w-prose text-muted">טקסט זמני: הסבר על שיטת האילוף של קובי.</p>
      </section>
    </ComingSoon>
  );
}
