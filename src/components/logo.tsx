import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";

/**
 * Logo badge (white paw on logo red, thin white ring) plus the display wordmark.
 * The paw is `logo-paw-white.png`, a 160px white-on-transparent asset derived from Kobi's JPEG
 * (docs/decisions.md #2). Replace with the vector logo when it arrives.
 * The badge eases down when the header shrinks on scroll (globals.css, .site-logo-badge); the link
 * keeps its 44px tap target either way.
 */
export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center gap-2.5 font-display text-wordmark leading-none text-white"
      aria-label={`${siteConfig.name}, לדף הבית`}
    >
      <span className="site-logo-badge relative size-10 shrink-0 overflow-hidden rounded-full bg-logo ring-2 ring-white">
        <Image src="/alpha-dog/logo-paw-white.png" alt="" fill sizes="40px" className="object-cover" />
      </span>
      {siteConfig.name}
    </Link>
  );
}
