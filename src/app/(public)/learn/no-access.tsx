import type { ReactNode } from "react";
import { AreaPage } from "@/components/area-page";
import { ArrowLink } from "@/components/ui/arrow-link";

/** Signed in, but no active access to this course. Only catalog data (public anyway) is shown. */
export function NoAccess({ title, slug, lead }: { title: string; slug: string; lead: ReactNode }) {
  return (
    <AreaPage title={title} lead={lead}>
      <p className="text-lg leading-relaxed">אין לך כרגע גישה לקורס הזה. אם כבר שילמת, כתבו לנו ונפתח לך אותו.</p>
      <div className="mt-6">
        <ArrowLink href={`/courses/${slug}`}>לעמוד הקורס</ArrowLink>
      </div>
    </AreaPage>
  );
}
