import { HeaderScrollState } from "@/components/header-scroll-state";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StickyDoors } from "@/components/sticky-doors";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <HeaderScrollState />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex flex-1 flex-col focus:outline-none">
        {children}
      </main>
      <SiteFooter />
      <StickyDoors />
    </>
  );
}
