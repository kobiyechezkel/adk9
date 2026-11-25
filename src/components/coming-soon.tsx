import type { ReactNode } from "react";
import { Section } from "./ui/layout";

/** Placeholder body for public pages that get real content in later sprints. */
export function ComingSoon({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <Section labelledBy="page-title">
      <h1 id="page-title" className="text-3xl font-bold sm:text-4xl">
        {title}
      </h1>
      <p className="mt-4 max-w-prose text-lg text-muted">{note ?? "העמוד בבנייה ויעלה בקרוב."}</p>
      {children}
    </Section>
  );
}
