import { Suspense } from "react";
import { AreaPage, AreaPending } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";
import { requireAdmin } from "@/lib/auth/session";
import { adminSections } from "./admin-sections";

type Section = (typeof adminSections)[number];

/** Placeholder for an admin area that gets built in a later sprint. Checks the admin role itself, not only the layout. */
export function AdminStub({ section }: { section: Section }) {
  return (
    <AreaPage title={section.label}>
      <Suspense fallback={<AreaPending />}>
        <StubBody section={section} />
      </Suspense>
    </AreaPage>
  );
}

async function StubBody({ section }: { section: Section }) {
  await requireAdmin(section.href);
  return (
    <>
      <p className="text-lg leading-relaxed">בקרוב. {section.soon}</p>
      <div className="mt-6">
        <ArrowLink href="/admin">חזרה לניהול</ArrowLink>
      </div>
    </>
  );
}

export function sectionFor(href: Section["href"]): Section {
  return adminSections.find((s) => s.href === href)!;
}
