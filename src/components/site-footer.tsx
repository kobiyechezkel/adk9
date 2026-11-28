import Link from "next/link";
import { footerLinks, siteConfig } from "@/config/site";
import { Ltr } from "./ltr";
import { Container } from "./ui/layout";

export function SiteFooter() {
  const { phone, email, businessName } = siteConfig.contact;
  const year = 2026; // Static so the footer stays prerendered.

  return (
    <footer className="on-wall mt-auto border-t border-white/10 pb-24 xl:pb-0">
      <Container className="flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="font-display text-4xl leading-none">{siteConfig.name}</p>
          <p className="text-wall-ink">קורסי אילוף כלבים אונליין עם קובי</p>
          {(phone || email) && (
            <address className="space-y-1 not-italic text-wall-ink">
              {phone && (
                <p>
                  טלפון:{" "}
                  <a href={`tel:${phone}`} className="text-white underline">
                    <Ltr>{phone}</Ltr>
                  </a>
                </p>
              )}
              {email && (
                <p>
                  דוא״ל:{" "}
                  <a href={`mailto:${email}`} className="text-white underline">
                    <Ltr>{email}</Ltr>
                  </a>
                </p>
              )}
            </address>
          )}
        </div>
        <nav aria-label="קישורי תחתית">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {footerLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-flex min-h-11 items-center font-semibold text-white underline-offset-4 hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
      <Container className="border-t border-white/10 py-4 text-sm text-wall-ink">
        © {year} {businessName ?? siteConfig.name}
      </Container>
    </footer>
  );
}
