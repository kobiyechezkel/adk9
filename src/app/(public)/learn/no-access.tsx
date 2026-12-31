import Link from "next/link";
import type { ReactNode } from "react";
import { AreaPage } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { ButtonLink } from "@/components/ui/button-link";
import { openOrder } from "@/lib/learn";

type OpenOrder = Awaited<ReturnType<typeof openOrder>>;

/** Signed in, but no active access to this course. Only catalog data (public anyway) and the user's own order are shown. */
export async function NoAccess({
  title,
  slug,
  price,
  userId,
  courseId,
  lead,
}: {
  title: string;
  slug: string;
  price: number | null;
  userId: string;
  courseId: string;
  lead: ReactNode;
}) {
  const order = await openOrder(userId, courseId);
  return (
    <AreaPage title={title} lead={lead}>
      <p className="text-lg leading-relaxed">אין לך כרגע גישה לקורס הזה.</p>
      <OpenOrderNotice order={order} />
      <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
        {/* No price: not on sale yet. An order under review: already paid, so no second purchase. */}
        {price && !order?.review ? <ButtonLink href={`/checkout/${slug}`}>לרכישה</ButtonLink> : null}
        <ArrowLink href={`/courses/${slug}`}>לעמוד הקורס</ArrowLink>
      </div>
      <PaidElsewhere />
    </AreaPage>
  );
}

/** A payment that may already have gone through: shown on the no-access screen and the checkout page. */
export function OpenOrderNotice({ order }: { order: OpenOrder }) {
  if (!order) return null;
  return (
    <div role="status" className="mt-6 border-2 border-foreground px-4 py-3 text-lg leading-relaxed">
      {order.review ? (
        <p className="font-semibold">התשלום שלך על הקורס התקבל ונמצא בבדיקה. קובי ייצור איתך קשר. אין צורך לשלם שוב.</p>
      ) : (
        <>
          <p className="font-semibold">יש לך תשלום על הקורס שעוד לא אושר. אם כבר שילמת, אל תשלם שוב.</p>
          {/* A plain link: the result page asks Cardcom, so it must not be prefetched. */}
          <a href={`/checkout/result?order=${order.id}`} className="mt-1 inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em]">
            לבדוק את מצב התשלום
          </a>
        </>
      )}
    </div>
  );
}

/** For a buyer who paid outside the site (bank transfer, cash): Kobi opens the course by hand. */
export function PaidElsewhere() {
  return (
    <p className="mt-6 text-muted leading-relaxed">
      שילמת בהעברה או בדרך אחרת?{" "}
      <Link href="/contact" className="font-semibold text-foreground underline decoration-1 underline-offset-[0.2em] hover:decoration-2">
        כתבו לנו
      </Link>{" "}
      ונפתח לך את הקורס.
    </p>
  );
}
