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
            <Link href={s.href} className="group flex items-center gap-4 py-4">
              <span className="flex-1">
                <span className="block font-display text-3xl leading-none group-hover:text-brand">{s.label}</span>
                <span className="mt-1 block text-muted">{s.hint ?? s.soon}</span>
              </span>
              {/* The chevron marks the row as a link on touch screens, where there is no hover. */}
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0 text-brand transition-transform group-hover:-translate-x-0.5">
                <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
