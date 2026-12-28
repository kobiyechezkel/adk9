import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/content";
import { activeAccess } from "@/lib/learn";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
  const access = await activeAccess(user.id);

  // Courses RLS returns published courses only, so a closed or archived course drops out here.
  const supabase = await createSupabaseServerClient();
  const { data: courses, error } = access.size
    ? await supabase.from("courses").select("id, slug, title").in("id", [...access.keys()]).order("sort_order")
    : { data: [], error: null };
  if (error) throw new Error(`learn: courses read failed: ${error.message}`);

  return (
    <>
      <p className="text-xl leading-relaxed">{firstName ? `שלום, ${firstName}.` : "שלום."}</p>
      {courses.length ? (
        <ul className="mt-8 border-b-2 border-foreground">
          {courses.map((c, i) => {
            const ends = access.get(c.id);
            return (
              <li key={c.id} className={`py-5 ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
                <Link href={`/learn/${c.slug}`} className="text-2xl font-bold underline decoration-2 underline-offset-[0.2em]">
                  {c.title}
                </Link>
                <p className="mt-1 text-muted">{ends ? `גישה עד ${formatDate(ends)}` : "גישה ללא הגבלת זמן"}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-lg leading-relaxed text-muted">
          עדיין אין לך קורס פתוח. אחרי הרכישה, הקורס יופיע כאן. אם כבר שילמת והקורס לא מופיע, כתבו לנו ונסדר את זה.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-x-8">
        <ArrowLink href="/courses">לכל הקורסים</ArrowLink>
        <ArrowLink href="/account">החשבון שלי</ArrowLink>
      </div>
    </>
  );
}
