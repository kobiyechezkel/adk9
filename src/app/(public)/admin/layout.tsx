import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Container } from "@/components/ui/layout";
import { requireAdmin } from "@/lib/auth/session";
import { adminSections } from "./admin-sections";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* The menu renders only after the admin check, so a student never receives the admin structure. */}
      <Suspense fallback={null}>
        <AdminNav />
      </Suspense>
      {children}
    </>
  );
}

async function AdminNav() {
  await requireAdmin();
  return (
    <nav aria-label="ניהול האתר" className="border-b-2 border-foreground bg-surface">
      {/* Phone: "ניהול" and "צפה באתר" share the first row and every section sits below it, all visible.
          From sm: one line, with "צפה באתר" at the end. */}
      <Container className="flex flex-wrap items-center gap-x-1 py-1.5">
        <Link href="/admin" className="me-2 inline-flex min-h-11 items-center px-2 font-display text-2xl leading-none">
          ניהול
        </Link>
        <Link href="/" className="ms-auto inline-flex min-h-11 items-center whitespace-nowrap px-2 font-bold text-brand underline decoration-2 sm:order-last">
          צפה באתר
        </Link>
        <div className="flex basis-full flex-wrap items-center gap-x-1 sm:basis-auto">
          {adminSections.map((s) => (
            <Link key={s.href} href={s.href} className="inline-flex min-h-11 items-center rounded-sm px-3 font-semibold hover:bg-background">
              {s.label}
            </Link>
          ))}
        </div>
      </Container>
    </nav>
  );
}
