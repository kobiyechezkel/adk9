import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireUser } from "@/lib/auth/session";
import { formatDate, formatPrice } from "@/lib/content";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "הרכישות שלי", robots: { index: false } };

const STATUS_LABEL = { pending: "ממתין", paid: "שולם", refunded: "הוחזר" } as const;

export default function PurchasesPage() {
  return (
    <AreaPage title="הרכישות שלי" lead={<ArrowLink href="/account">החשבון שלי</ArrowLink>}>
      <Suspense fallback={<AreaPending />}>
        <Purchases />
      </Suspense>
    </AreaPage>
  );
}

async function Purchases() {
  const user = await requireUser("/account/purchases");
  // The buyer's own orders, through their session. Pending orders (abandoned
  // payment pages) are left out: the buyer would read them as a stuck payment. Kobi sees them in /admin/orders.
  const supabase = await createSupabaseServerClient();
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, course_title, amount_agorot, status, document_number, created_at, paid_at")
    .eq("user_id", user.id) // RLS shows an admin every order: keep it to their own
    .in("status", ["paid", "refunded"])
    .order("created_at", { ascending: false });
  if (error) throw new Error(`purchases: orders read failed: ${error.message}`);

  if (!orders.length) {
    return (
      <>
        <p className="text-lg leading-relaxed text-muted">עוד לא רכשת קורס.</p>
        <div className="mt-6">
          <ArrowLink href="/courses">לכל הקורסים</ArrowLink>
        </div>
      </>
    );
  }

  return (
    <ul className="border-b-2 border-foreground">
      {orders.map((o, i) => (
        <li key={o.id} className={`py-5 ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 className="text-xl font-bold">{o.course_title}</h2>
            <span className="text-xl font-bold tabular-nums">{formatPrice(o.amount_agorot)}</span>
          </div>
          <p className="mt-1 text-muted">
            {formatDate(o.paid_at ?? o.created_at)} · <span className={o.status === "paid" ? "font-semibold text-foreground" : undefined}>{STATUS_LABEL[o.status]}</span>
            {o.document_number && <> · חשבונית מס קבלה מס׳ <span className="tabular-nums">{o.document_number}</span></>}
          </p>
        </li>
      ))}
    </ul>
  );
}
