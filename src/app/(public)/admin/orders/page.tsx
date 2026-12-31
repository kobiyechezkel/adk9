import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { Ltr } from "@/components/ltr";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate, formatPrice } from "@/lib/content";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { userEmails } from "../students/students";
import { OrderAction } from "./order-actions";
import { ageLabel, inStuckWindow, pageNumber, PER_PAGE, REVIEW_REASON, STATUS_LABEL } from "./orders";

export const metadata: Metadata = { title: "רכישות | ניהול", robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AreaPage title="רכישות" lead={<ArrowLink href="/admin">חזרה לניהול</ArrowLink>}>
      <Suspense fallback={<AreaPending />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </AreaPage>
  );
}

async function Orders({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/orders");
  const page = pageNumber((await searchParams).page);
  return <OrdersView page={page} {...await loadOrders(page)} />;
}

/** A plain function, not a component: it reads the clock, which runs only at request time (after requireAdmin). */
async function loadOrders(page: number) {
  // Orders through the admin's own session (orders_select_admin); emails need the service role.
  const supabase = await createSupabaseServerClient();
  const from = (page - 1) * PER_PAGE;
  const [orders, emails] = await Promise.all([
    supabase
      .from("orders")
      .select("id, user_id, course_title, amount_agorot, status, needs_review, review_reasons, document_number, cardcom_transaction_id, created_at, paid_at, page_created_at")
      .order("needs_review", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PER_PAGE), // one extra row says whether a next page exists
    userEmails(createSupabaseAdminClient()),
  ]);
  if (orders.error) throw new Error(`orders: read failed: ${orders.error.message}`);
  const now = Date.now();
  const rows = orders.data.slice(0, PER_PAGE).map((o) => ({
    ...o,
    email: emails.get(o.user_id) ?? "(משתמש שנמחק)",
    // A handled review keeps its reasons; confirmPayment won't ask Cardcom about it again.
    stuck: o.status === "pending" && !o.needs_review && !o.review_reasons.length && inStuckWindow(o.page_created_at, now),
    age: o.status === "pending" ? ageLabel(o.page_created_at ?? o.created_at, now) : null,
  }));
  return { rows, hasNext: orders.data.length > PER_PAGE };
}

function OrdersView({ page, rows, hasNext }: { page: number } & Awaited<ReturnType<typeof loadOrders>>) {
  return (
    <>
      <p className="mb-6 text-lg leading-relaxed">
        כל ההזמנות מהאתר. הזמנות שצריכות בדיקה מופיעות ראשונות. החזר כספי עושים קודם בממשק של Cardcom, ורק אחר כך מסמנים כאן
        &quot;הוחזר&quot;: עד אז לתלמיד עדיין יש גישה לקורס.
      </p>
      {rows.length ? (
        <ul className="border-b-2 border-foreground">
          {rows.map((o, i) => {
            const label = `${o.email}, ${o.course_title}`;
            return (
              <li key={o.id} className={`py-5 ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 className="text-lg font-bold">{o.course_title}</h2>
                  <span className="text-lg font-bold tabular-nums">{formatPrice(o.amount_agorot)}</span>
                </div>
                <p className="[overflow-wrap:anywhere]">
                  <Ltr>{o.email}</Ltr>
                </p>
                <p className="text-sm text-muted">
                  <span className={o.status === "pending" ? undefined : "font-semibold text-foreground"}>{STATUS_LABEL[o.status]}</span>
                  {" · "}
                  {formatDate(o.paid_at ?? o.created_at)}
                  {o.age && ` · ${o.age}`}
                  {o.document_number && (
                    <>
                      {" · "}חשבונית <span className="tabular-nums">{o.document_number}</span>
                    </>
                  )}
                </p>
                {/* To match the row to Cardcom's dashboard: the transaction once paid, else the order id (sent as ReturnValue). */}
                <p className="text-sm text-muted [overflow-wrap:anywhere]">
                  {o.cardcom_transaction_id ? "עסקה ב־Cardcom: " : "מזהה הזמנה: "}
                  <Ltr className="tabular-nums">{o.cardcom_transaction_id ?? o.id}</Ltr>
                </p>
                {o.needs_review && (
                  <div className="mt-3 border-2 border-brand p-3">
                    <p className="font-bold text-brand">צריך בדיקה</p>
                    <ul className="mt-1 list-disc space-y-1 ps-5">
                      {(o.review_reasons.length ? o.review_reasons : ["לא נשמרה סיבה."]).map((r) => (
                        <li key={r}>{REVIEW_REASON[r] ?? r}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {(o.status === "paid" || o.stuck || o.needs_review) && (
                  <div className="mt-2 flex flex-wrap gap-x-6">
                    {o.stuck && <OrderAction kind="check" orderId={o.id} label={label} />}
                    {o.needs_review && <OrderAction kind="handled" orderId={o.id} label={label} />}
                    {o.status === "paid" && <OrderAction kind="refund" orderId={o.id} label={label} />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">{page > 1 ? "אין הזמנות בעמוד הזה." : "עוד אין הזמנות."}</p>
      )}
      {(page > 1 || hasNext) && (
        <nav aria-label="עמודים" className="mt-6 flex justify-between gap-6 font-bold">
          {page > 1 ? (
            <Link href={page === 2 ? "/admin/orders" : `/admin/orders?page=${page - 1}`} className="inline-flex min-h-11 items-center underline">
              הזמנות חדשות יותר
            </Link>
          ) : (
            <span />
          )}
          {hasNext && (
            <Link href={`/admin/orders?page=${page + 1}`} className="inline-flex min-h-11 items-center underline">
              הזמנות ישנות יותר
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
