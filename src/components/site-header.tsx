import Link from "next/link";
import { authLinks, coursesCta, getNavItems, getPublishedContentFlags, primaryCta, siteConfig } from "@/config/site";
import { Logo } from "./logo";
import { NavMenu } from "./nav-menu";
import { TabIcon } from "./notice";
import { Container } from "./ui/layout";

const headerTab =
  "inline-flex min-h-10 items-center gap-2 rounded-b-[3px] bg-background px-3.5 text-[0.9375rem] font-bold text-brand transition-colors hover:bg-surface";

export async function SiteHeader() {
  const flags = await getPublishedContentFlags();
  const items = getNavItems({ ...flags, launch: siteConfig.launch });

  return (
    <header className="on-wall sticky top-0 z-30 border-b border-white/10">
      <Container className="relative flex h-16 items-center gap-6">
        <Logo />
        <NavMenu
          items={items}
          authLinks={[authLinks.register, authLinks.login]}
          cta={
            // Both doors, equal weight. On mobile the bottom bar carries them instead.
            <div className="hidden items-start gap-1.5 self-start xl:flex">
              <Link href={primaryCta.href} className={headerTab} data-testid="header-cta">
                <TabIcon kind="assessment" className="size-5" />
                {primaryCta.label}
              </Link>
              <Link href={coursesCta.href} className={headerTab} data-testid="header-courses">
                <TabIcon kind="courses" className="size-5" />
                {coursesCta.label}
              </Link>
            </div>
          }
        />
      </Container>
    </header>
  );
}
