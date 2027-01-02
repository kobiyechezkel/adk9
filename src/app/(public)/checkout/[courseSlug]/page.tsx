import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { Ltr } from "@/components/ltr";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireUser } from "@/lib/auth/session";
import { formatPrice, isValidSlug } from "@/lib/content";
import { paymentsOpenToAll } from "@/lib/cardcom";
import { activeAccess, openOrder } from "@/lib/learn";
import { ACCESS_MONTHS } from "@/lib/payments";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OpenOrderNotice, PaidElsewhere } from "../../learn/no-access";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "תשלום על הקורס", robots: { index: false } };

type Params = Promise<{ courseSlug: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <AreaPage title="תשלום על הקורס">
          <AreaPending />
        </AreaPage>
      }
    >
      <Checkout params={params} />
    </Suspense>
  );
}

const ruleRow = "grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:items-baseline";

async function Checkout({ params }: { params: Params }) {
  const { courseSlug } = await params;
  const user = await requireUser(`/checkout/${encodeURIComponent(courseSlug)}`);
  if (!isValidSlug(courseSlug)) notFound();

  const supabase = await createSupabaseServerClient();
  const { data: course, error } = await supabase
    .from("courses")
    .select("id, slug, title, price_agorot")
    .eq("slug", courseSlug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`checkout: course read failed: ${error.message}`);
  if (!course) notFound();

  const back = <ArrowLink href={`/courses/${course.slug}`}>לעמוד הקורס</ArrowLink>;

  if ((await activeAccess(user.id)).has(course.id)) {
    return (
      <AreaPage title={course.title} lead={back}>
        <p className="text-lg leading-relaxed">הקורס כבר פתוח לך. אין צורך לשלם שוב.</p>
        <div className="mt-6">
          <ArrowLink href={`/learn/${course.slug}`}>לצפייה בקורס</ArrowLink>
        </div>
      </AreaPage>
    );
  }

  if (!course.price_agorot) notFound();
  const order = await openOrder(user.id, course.id);
  // Outside Live only an admin may pay (the action checks it too): previews share the production database.
  const testOnly = !paymentsOpenToAll() && user.role !== "admin";

  return (
    <AreaPage title={course.title} lead={back}>
      <h2 className="sr-only">פרטי הרכישה</h2>
      <dl className="border-b-2 border-foreground">
        <div className={`${ruleRow} border-t-2 border-foreground`}>
          <dt className="font-semibold text-muted">מחיר</dt>
          <dd className="text-3xl font-bold tabular-nums">{formatPrice(course.price_agorot)}</dd>
        </div>
        <div className={`${ruleRow} border-t border-line`}>
          <dt className="font-semibold text-muted">גישה לקורס</dt>
          <dd className="text-lg">{ACCESS_MONTHS} חודשים מיום התשלום, מכל מכשיר</dd>
        </div>
        <div className={`${ruleRow} border-t border-line`}>
          <dt className="font-semibold text-muted">חשבונית מס קבלה</dt>
          <dd className="text-lg break-all">
            <Ltr>{user.email}</Ltr>
          </dd>
        </div>
      </dl>

      <p className="mt-6 text-lg leading-relaxed">
        התשלום מתבצע בדף התשלום המאובטח של קארדקום. פרטי הכרטיס לא עוברים דרכנו ולא נשמרים אצלנו.
      </p>

      <OpenOrderNotice order={order} />

      {testOnly ? (
        <p className="mt-6 border-2 border-foreground px-4 py-3 text-lg font-semibold leading-relaxed">
          באתר הזה התשלום פתוח רק לבדיקות של מנהל האתר.
        </p>
      ) : (
        !order?.review && <CheckoutForm courseSlug={course.slug} />
      )}
      <PaidElsewhere />

      <p className="mt-4 text-muted leading-relaxed">
        המעבר לתשלום הוא אישור של{" "}
        <Link href="/terms" className="font-semibold text-foreground underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
          תנאי השימוש
        </Link>{" "}
        ושל{" "}
        <Link href="/privacy" className="font-semibold text-foreground underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
          מדיניות הפרטיות
        </Link>
        .
      </p>
    </AreaPage>
  );
}
