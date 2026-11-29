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
      <Container className="flex flex-wrap items-center gap-x-1 py-1.5">
        <Link href="/admin" className="me-3 inline-flex min-h-11 items-center px-2 font-display text-2xl leading-none">
          ניהול
        </Link>
        {adminSections.map((s) => (
          <Link key={s.href} href={s.href} className="inline-flex min-h-11 items-center rounded-sm px-3 font-semibold hover:bg-background">
            {s.label}
          </Link>
        ))}
        <Link href="/" className="ms-auto inline-flex min-h-11 items-center px-3 font-bold text-brand underline decoration-2">
          צפה באתר
        </Link>
      </Container>
    </nav>
  );
}
