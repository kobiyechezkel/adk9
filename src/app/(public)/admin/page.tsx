import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { requireAdmin } from "@/lib/auth/session";
import { adminSections } from "./admin-sections";

export const metadata: Metadata = { title: "ניהול", robots: { index: false } };

export default function AdminHomePage() {
  return (
    <AreaPage title="ניהול האתר">
      <Suspense fallback={<AreaPending />}>
        <AdminHome />
      </Suspense>
    </AreaPage>
  );
}

async function AdminHome() {
  const admin = await requireAdmin();
  const firstName = admin.fullName?.split(/\s+/)[0];
  return (
    <>
      <p className="text-xl leading-relaxed">{firstName ? `שלום, ${firstName}.` : "שלום."}</p>
      <ul className="mt-6 border-b-2 border-foreground">
        {adminSections.map((s, i) => (
          <li key={s.href} className={i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}>
            <Link href={s.href} className="group block py-4">
              <span className="font-display text-3xl leading-none group-hover:text-brand">{s.label}</span>
              <span className="mt-1 block text-muted">{s.soon}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
