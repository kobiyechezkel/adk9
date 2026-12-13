import type { ReactNode } from "react";
import { Container } from "./ui/layout";

/**
 * A signed-in area page on paper: the title prerenders into the static shell, and everything that reads
 * the session goes in `children`, which the caller wraps in <Suspense> (required by Cache Components).
 */
/** `lead` sits above the title, for a back link. */
export function AreaPage({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section data-no-sticky-doors="" aria-labelledby="area-title" className="py-12 sm:py-16">
      <Container>
        {lead && <div className="mb-3">{lead}</div>}
        <h1 id="area-title" className="font-display text-[clamp(3rem,2.2rem+3vw,4.5rem)] leading-[0.92] text-balance">
          {title}
        </h1>
        <div className="mt-6 max-w-[62ch]">{children}</div>
      </Container>
    </section>
  );
}

/** Shown for the instant before the session is read. */
export function AreaPending() {
  return <p className="text-lg text-muted">רגע…</p>;
}
