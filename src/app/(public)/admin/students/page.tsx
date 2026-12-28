import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { Ltr } from "@/components/ltr";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate } from "@/lib/content";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { GrantForm, RevokeButton } from "./access-forms";
import { userEmails } from "./students";

export const metadata: Metadata = { title: "תלמידים | ניהול", robots: { index: false } };

export default function Page() {
  return (
    <AreaPage title="תלמידים" lead={<ArrowLink href="/admin">חזרה לניהול</ArrowLink>}>
      <Suspense fallback={<AreaPending />}>
        <Students />
      </Suspense>
    </AreaPage>
  );
}

async function Students() {
  await requireAdmin("/admin/students");
  const { courses, rows } = await loadStudents();
  return <StudentsView courses={courses} rows={rows} />;
}

/** A plain function, not a component: it reads the clock, which runs only at request time (after requireAdmin). */
async function loadStudents() {
  // Courses and entitlements through the admin's own session (admin RLS); emails need the service role.
  const supabase = await createSupabaseServerClient();
  const [courses, grants, emails] = await Promise.all([
    supabase.from("courses").select("id, title, status").neq("status", "archived").order("sort_order"),
    supabase
      .from("entitlements")
      .select("id, user_id, course_id, kind, starts_at, ends_at, course:courses!entitlements_course_id_fkey(title)")
      .order("created_at", { ascending: false })
      .limit(200),
    userEmails(createSupabaseAdminClient()),
  ]);
  if (courses.error) throw new Error(`students: courses read failed: ${courses.error.message}`);
  if (grants.error) throw new Error(`students: entitlements read failed: ${grants.error.message}`);

  const now = Date.now();
  const rows = grants.data.map((g) => ({
    ...g,
    email: emails.get(g.user_id) ?? "(משתמש שנמחק)",
    active: Date.parse(g.starts_at) <= now && (g.ends_at === null || Date.parse(g.ends_at) > now),
    upcoming: Date.parse(g.starts_at) > now,
  }));
  return { courses: courses.data, rows };
}

function StudentsView({ courses, rows }: Awaited<ReturnType<typeof loadStudents>>) {
  return (
    <>
      <p className="mb-6 text-lg leading-relaxed">
        אחרי שתלמיד שילם, פותחים לו כאן את הקורס. התלמיד צריך להירשם לאתר קודם, עם אותו מייל.
      </p>
      <GrantForm courses={courses} />

      <h2 className="mt-12 text-xl font-bold">גישות לקורסים</h2>
      {rows.length ? (
        <ul className="mt-4 border-b-2 border-foreground">
          {rows.map((r, i) => (
            <li
              key={r.id}
              className={`flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4 ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}
            >
              <div className="min-w-0">
                <p className="font-bold [overflow-wrap:anywhere]">
                  <Ltr>
                    {r.email}
                  </Ltr>
                </p>
                <p>{r.course?.title ?? "ללא קורס"}</p>
                <p className="text-sm text-muted">
                  {r.active ? (r.ends_at ? `פתוח עד ${formatDate(r.ends_at)}` : "פתוח ללא הגבלת זמן") : r.upcoming ? "עוד לא התחיל" : `הסתיים ב־${formatDate(r.ends_at!)}`}
                </p>
              </div>
              {r.active && <RevokeButton id={r.id} label={`${r.email}, ${r.course?.title ?? ""}`} />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-muted">עוד לא נפתחו קורסים לתלמידים.</p>
      )}
    </>
  );
}
