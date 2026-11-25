import { authLinks, getNavItems, getPublishedContentFlags, primaryCta, siteConfig } from "@/config/site";
import { Logo } from "./logo";
import { NavMenu } from "./nav-menu";
import { ButtonLink } from "./ui/button-link";
import { Container } from "./ui/layout";

export async function SiteHeader() {
  const flags = await getPublishedContentFlags();
  const items = getNavItems({ ...flags, launch: siteConfig.launch });

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-background/95 backdrop-blur">
      <Container className="relative flex h-16 items-center gap-4">
        <Logo />
        <NavMenu
          items={items}
          authLinks={[authLinks.register, authLinks.login]}
          cta={
            <ButtonLink href={primaryCta.href} size="sm" data-testid="header-cta">
              <span className="sm:hidden">לבדיקת התאמה</span>
              <span className="hidden sm:inline">{primaryCta.label}</span>
            </ButtonLink>
          }
        />
      </Container>
    </header>
  );
}
