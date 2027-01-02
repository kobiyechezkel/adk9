import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/(public)/(auth)/actions";
import { AreaPage, AreaPending } from "@/components/area-page";
import { Ltr } from "@/components/ltr";
import { ArrowLink } from "@/components/ui/arrow-link";
import { buttonClasses } from "@/components/ui/button-link";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "החשבון שלי", robots: { index: false } };

export default function AccountPage() {
  return (
    <AreaPage title="החשבון שלי">
      <Suspense fallback={<AreaPending />}>
        <Account />
      </Suspense>
    </AreaPage>
  );
}

async function Account() {
  const user = await requireUser("/account");
  return (
    <>
      <dl className="border-b-2 border-foreground">
        <div className="grid gap-1 border-t-2 border-foreground py-4 sm:grid-cols-[10rem_1fr]">
          <dt className="font-semibold text-muted">שם</dt>
          <dd className="text-lg">{user.fullName ?? "לא הוזן"}</dd>
        </div>
        <div className="grid gap-1 border-t border-line py-4 sm:grid-cols-[10rem_1fr]">
          <dt className="font-semibold text-muted">אימייל</dt>
          <dd className="text-lg">
            <Ltr>{user.email}</Ltr>
          </dd>
        </div>
      </dl>
      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
        <form action={signOut}>
          <button type="submit" className={buttonClasses("secondary")}>
            להתנתקות
          </button>
        </form>
        {user.role === "admin" ? <ArrowLink href="/admin">לניהול האתר</ArrowLink> : <ArrowLink href="/learn">הלמידה שלי</ArrowLink>}
        <ArrowLink href="/account/purchases">הרכישות שלי</ArrowLink>
      </div>
    </>
  );
}
