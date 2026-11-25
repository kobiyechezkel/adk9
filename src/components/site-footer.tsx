import Link from "next/link";
import { footerLinks, siteConfig } from "@/config/site";
import { Ltr } from "./ltr";
import { Container } from "./ui/layout";

export function SiteFooter() {
  const { phone, email, businessName } = siteConfig.contact;
  const year = 2026; // Static so the footer stays prerendered; update with the design pass.

  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <Container className="flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="text-lg font-bold">{siteConfig.name}</p>
          {(phone || email) && (
            <address className="space-y-1 not-italic text-muted">
              {phone && (
                <p>
                  טלפון:{" "}
                  <a href={`tel:${phone}`} className="underline">
                    <Ltr>{phone}</Ltr>
                  </a>
                </p>
              )}
              {email && (
                <p>
                  דוא״ל:{" "}
                  <a href={`mailto:${email}`} className="underline">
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
                <Link href={link.href} className="underline-offset-4 hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
      <Container className="border-t border-line py-4 text-sm text-muted">
        © {year} {businessName ?? siteConfig.name}
      </Container>
    </footer>
  );
}
