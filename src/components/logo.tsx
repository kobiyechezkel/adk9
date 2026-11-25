import Link from "next/link";
import { siteConfig } from "@/config/site";

/** Text wordmark until the approved logo arrives (docs/decisions.md #2). */
export function Logo() {
  return (
    <Link href="/" className="text-xl font-extrabold tracking-tight text-brand" aria-label={`${siteConfig.name}, לדף הבית`}>
      {siteConfig.name}
    </Link>
  );
}
