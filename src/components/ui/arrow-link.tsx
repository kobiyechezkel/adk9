import Link from "next/link";

/**
 * Bold underlined text link with a chevron pointing to the end of the reading line (left in RTL).
 * `back` flips it to the start (right in RTL), for a "previous" step in a sequence.
 */
export function ArrowLink({ href, children, onWall = false, back = false }: { href: string; children: string; onWall?: boolean; back?: boolean }) {
  return (
    <Link
      href={href}
      className={`group inline-flex min-h-11 items-center gap-1.5 font-bold underline decoration-2 ${
        onWall ? "text-white" : "text-brand"
      }`}
    >
      {back && <Chevron d="M8 5l5 5-5 5" nudge="group-hover:translate-x-0.5" />}
      {children}
      {!back && <Chevron d="M12 5l-5 5 5 5" nudge="group-hover:-translate-x-0.5" />}
    </Link>
  );
}

function Chevron({ d, nudge }: { d: string; nudge: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`size-4 transition-transform ${nudge}`}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
