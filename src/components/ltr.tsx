import type { ReactNode } from "react";

/**
 * Isolates left-to-right content (phone numbers, emails, URLs, code) inside RTL text
 * so digits and symbols keep their order.
 */
export function Ltr({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <bdi dir="ltr" className={className}>
      {children}
    </bdi>
  );
}
