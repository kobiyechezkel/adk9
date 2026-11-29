import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "הלמידה שלי", robots: { index: false } };

export default function LearnPage() {
  return (
    <AreaPage title="הלמידה שלי">
      <Suspense fallback={<AreaPending />}>
        <Learn />
      </Suspense>
    </AreaPage>
  );
}

async function Learn() {
  const user = await requireUser("/learn");
  const firstName = user.fullName?.split(/\s+/)[0];
  return (
    <>
      <p className="text-xl leading-relaxed">{firstName ? `שלום, ${firstName}.` : "שלום."}</p>
      <p className="mt-3 text-lg leading-relaxed text-muted">
        הקורסים שלך יופיעו כאן, עם השיעור הבא שמחכה לך. בינתיים אפשר להכיר את הקורסים ולראות מה מתאים לכלב שלך.
      </p>
      <div className="mt-6 flex flex-wrap gap-x-8">
        <ArrowLink href="/courses">לכל הקורסים</ArrowLink>
        <ArrowLink href="/account">החשבון שלי</ArrowLink>
      </div>
    </>
  );
}
