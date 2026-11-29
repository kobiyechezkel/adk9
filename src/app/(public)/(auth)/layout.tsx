import type { ReactNode } from "react";
import { Sheet } from "@/components/notice";
import { Container } from "@/components/ui/layout";

/** Every auth page is one sheet taped to the wall: the whole task on a single notice. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <section data-no-sticky-doors="" className="on-wall flex-1 pb-16 pt-8 sm:pb-24 sm:pt-14">
      <Container>
        <Sheet className="mx-auto max-w-md px-5 pb-7 pt-9 sm:px-9 sm:pb-9 sm:pt-11">{children}</Sheet>
      </Container>
    </section>
  );
}
