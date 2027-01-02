import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { ButtonLink } from "@/components/ui/button-link";
import { requireUser } from "@/lib/auth/session";
import { courseWithLessons } from "@/lib/learn";
import { UUID } from "@/lib/mux";
import { confirmPayment, type ConfirmResult } from "@/lib/payments";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { viewFor, type ResultView } from "./view";

/**
 * Where Cardcom sends the buyer back (design step 11). Display only: access is opened by confirmPayment,
 * which this page runs once for a pending order, so a buyer whose webhook is late isn't left waiting.
 * Never inside "use cache", and nothing in the site links here, so no prefetch triggers the check.
 */

export const metadata: Metadata = { title: "תוצאת התשלום", robots: { index: false } };

type SearchParams = Promise<{ order?: string | string[] }>;

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <AreaPage title="רגע, בודקים את התשלום">
          <AreaPending />
        </AreaPage>
      }
    >
      <Result searchParams={searchParams} />
    </Suspense>
  );
}

type OrderRow = {
  status: "pending" | "paid" | "refunded";
  needs_review: boolean;
  review_reasons: string[];
  cardcom_low_profile_id: string | null;
  document_number: string | null;
  course_title: string;
  course: { slug: string } | null;
};

async function readOrder(orderId: string, userId: string): Promise<OrderRow | null> {
  // The user's session and their own id: RLS shows an admin every order, so the filter keeps it to the buyer's.
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("orders")
    .select("status, needs_review, review_reasons, cardcom_low_profile_id, document_number, course_title, course:courses(slug)")
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`checkout result: order read failed: ${error.message}`);
  return data;
}

async function Result({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).order;
  const orderId = typeof raw === "string" ? raw : "";
  if (!UUID.test(orderId)) notFound();
  const user = await requireUser(`/checkout/result?order=${orderId}`);

  let order = await readOrder(orderId, user.id);
  if (!order) notFound();

  let result: ConfirmResult | null = null;
  if (order.status === "pending" && order.cardcom_low_profile_id) {
    try {
      result = await confirmPayment(orderId);
    } catch {
      result = "unfinished";
    }
    if (result === "unknown_order") notFound();
    order = (await readOrder(orderId, user.id)) ?? order;
  }

  const slug = order.course?.slug;
  const view = viewFor(order, result);
  const lessons = view === "paid" && slug ? await paidLessons(slug) : [];
  const content: Record<ResultView, { title: string; body: ReactNode }> = {
    paid: {
      title: "התשלום התקבל",
      body: (
        <>
          <Lines>
            הקורס <strong>{order.course_title}</strong> פתוח לך עכשיו.{" "}
            {order.document_number ? "חשבונית מס קבלה נשלחה לאימייל שלך." : "את החשבונית אנחנו עוד בודקים, והיא תישלח לאימייל שלך."}
          </Lines>
          {slug && lessons.length > 0 ? (
            <div className="mt-8">
              <p className="text-lg font-bold">{lessons.length === 1 ? "שיעור אחד מחכה לך" : `${lessons.length} שיעורים מחכים לך`}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-3">
                <ButtonLink href={`/learn/${slug}/${lessons[0].slug}`}>להתחיל את השיעור הראשון</ButtonLink>
                <ArrowLink href={`/learn/${slug}`}>לכל שיעורי הקורס</ArrowLink>
              </div>
            </div>
          ) : (
            <Links>{slug ? <ArrowLink href={`/learn/${slug}`}>לצפייה בקורס</ArrowLink> : <ArrowLink href="/learn">הלמידה שלי</ArrowLink>}</Links>
          )}
        </>
      ),
    },
    not_paid: {
      title: "התשלום לא הושלם",
      body: (
        <>
          <Lines>לא חויבת. אפשר לנסות שוב, או לשלם בכרטיס אחר.</Lines>
          <Links>{slug && <ArrowLink href={`/checkout/${slug}`}>חזרה לתשלום</ArrowLink>}</Links>
        </>
      ),
    },
    unfinished: {
      title: "התשלום עוד לא אושר",
      body: (
        <>
          <Lines>
            אם כבר שילמת, האישור מקארדקום מגיע בדרך כלל תוך דקה, והקורס ייפתח לבד. אם יצאת מדף התשלום בלי לשלם, אפשר לחזור
            אליו.
          </Lines>
          <Links>
            {/* A plain link: a full reload runs the check again, and nothing prefetches it. */}
            <a href={`/checkout/result?order=${orderId}`} className="inline-flex min-h-11 items-center font-bold text-brand underline decoration-2">
              לבדוק שוב
            </a>
            {slug && <ArrowLink href={`/checkout/${slug}`}>חזרה לתשלום</ArrowLink>}
          </Links>
        </>
      ),
    },
    review: {
      title: "התשלום התקבל",
      body: (
        <>
          <Lines>התשלום התקבל ואנחנו בודקים אותו. קובי ייצור איתך קשר.</Lines>
          <Links>
            <ArrowLink href="/account">החשבון שלי</ArrowLink>
          </Links>
        </>
      ),
    },
    refunded: {
      title: "ההזמנה הוחזרה",
      body: (
        <>
          <Lines>הכסף על ההזמנה הזו הוחזר, והגישה לקורס {order.course_title} שנפתחה בהזמנה הזו הסתיימה.</Lines>
          <Links>
            <ArrowLink href="/courses">לכל הקורסים</ArrowLink>
          </Links>
        </>
      ),
    },
  };

  const { title, body } = content[view];
  return (
    <AreaPage title={title}>
      {body}
    </AreaPage>
  );
}

/** The course's published lessons in order; empty on a read error, so the success page still shows its plain link. */
async function paidLessons(slug: string): Promise<{ slug: string }[]> {
  try {
    return (await courseWithLessons(slug))?.lessons ?? [];
  } catch (error) {
    console.error(JSON.stringify({ at: "checkout result lessons", slug, error: String(error) }));
    return [];
  }
}

function Lines({ children }: { children: ReactNode }) {
  return <p className="text-lg leading-relaxed">{children}</p>;
}

function Links({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2">{children}</div>;
}
