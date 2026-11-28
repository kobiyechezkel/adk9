import Link from "next/link";
import { siteConfig } from "@/config/site";

/** Display wordmark on the wall until the approved vector logo arrives (docs/decisions.md #2). */
export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center font-display text-wordmark leading-none text-white"
      aria-label={`${siteConfig.name}, לדף הבית`}
    >
      {siteConfig.name}
    </Link>
  );
}
