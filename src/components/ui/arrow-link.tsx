import Link from "next/link";

/** Bold underlined text link with a chevron pointing to the end of the reading line (left in RTL). */
export function ArrowLink({ href, children, onWall = false }: { href: string; children: string; onWall?: boolean }) {
  return (
    <Link
      href={href}
      className={`group inline-flex min-h-11 items-center gap-1.5 font-bold underline decoration-2 ${
        onWall ? "text-white" : "text-brand"
      }`}
    >
      {children}
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 transition-transform group-hover:-translate-x-0.5">
        <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </Link>
  );
}
