import Link from "next/link";
import { Suspense } from "react";
import { coursesCta, getNavItems, primaryCta, siteConfig } from "@/config/site";
import { getPublishedContentFlags } from "@/lib/content-flags";
import { AccountLinks, GuestLinks } from "./account-links";
import { Logo } from "./logo";
import { NavMenu } from "./nav-menu";
import { TabIcon } from "./notice";
import { Container } from "./ui/layout";

/**
 * Paper tab hanging from the bar. Its focus ring is ink, drawn inset on the paper:
 * outside it would land on the wall (invisible ink) or run past the bar's edge.
 */
const headerTab =
  "inline-flex min-h-10 items-center gap-2 rounded-b-[3px] bg-background px-3.5 text-tab-sm font-bold text-brand shadow-sheet transition-colors [--focus-offset:-5px] [--focus-ring:var(--color-focus)] hover:bg-surface";

export async function SiteHeader() {
  const flags = await getPublishedContentFlags();
  const items = getNavItems({ ...flags, launch: siteConfig.launch });

  return (
    // The header is a fixed-height sticky slot, so its space in the page never changes; only the panel
    // inside it morphs (globals.css). Changing the slot's height would move the page and, through scroll
    // anchoring, the scroll position, which flipped the scroll state back and forth near the top.
    <>
    {/* The wall behind the header slot at the very top of the document. The slot is transparent so the
        page can scroll behind the inset glass; without this strip, insetting the bar while the page is
        still within 64px of the top uncovered the white body around it. It scrolls away with the page. */}
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-wall" />
    <header className="site-header pointer-events-none sticky top-0 z-30 h-16">
      <div className="site-header-panel on-wall pointer-events-auto border border-transparent">
      <Container className="site-header-bar relative flex items-center gap-6">
        <Logo />
        <NavMenu
          items={items}
          account={
            <Suspense fallback={<GuestLinks variant="wall" />}>
              <AccountLinks variant="wall" />
            </Suspense>
          }
          drawerAccount={
            <Suspense fallback={<GuestLinks variant="drawer" />}>
              <AccountLinks variant="drawer" />
            </Suspense>
          }
          cta={
            // Both doors, equal weight, hanging from the bar's bottom edge (below its 1px rule).
            // On mobile the bottom bar carries them instead.
            <div className="header-doors absolute end-4 top-full mt-px hidden gap-1.5 sm:end-6 xl:flex">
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
      </div>
    </header>
    </>
  );
}
