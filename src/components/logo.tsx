import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";

/**
 * Logo badge (white paw on logo red, thin white ring) plus the display wordmark.
 * The source is a black paw on a white JPEG (docs/decisions.md #2): invert turns
 * the paw white and the background black, and screen blending drops the black.
 * Replace with the vector logo when it arrives.
 */
export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center gap-2.5 font-display text-wordmark leading-none text-white"
      aria-label={`${siteConfig.name}, לדף הבית`}
    >
      <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-logo ring-2 ring-white">
        <Image
          src="/alpha-dog/alpha-dog-logo-paw.jpeg"
          alt=""
          fill
          sizes="44px"
          className="object-cover invert mix-blend-screen"
        />
      </span>
      {siteConfig.name}
    </Link>
  );
}
