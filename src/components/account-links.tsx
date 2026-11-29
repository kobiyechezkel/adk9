import Link from "next/link";
import { authLinks, type NavLink } from "@/config/site";
import { getCurrentUser } from "@/lib/auth/session";

type Variant = "wall" | "drawer";

const classes: Record<Variant, string> = {
  // Matches the top-level nav links set on the wall.
  wall: "rounded-sm px-3 py-2 font-semibold text-white hover:bg-white/10",
  // Matches the paper drawer links (44px tap height).
  drawer: "rounded-sm px-3 py-2.5 font-semibold hover:bg-surface",
};

const guestLinks: NavLink[] = [authLinks.register, authLinks.login];

/** The header's account links before the session is known, and for guests. */
export function GuestLinks({ variant }: { variant: Variant }) {
  return <LinkList links={guestLinks} variant={variant} />;
}

/**
 * The header's account links for whoever is signed in. Reads the session, so render it inside
 * <Suspense fallback={<GuestLinks …/>}>: the rest of the header stays in the static shell.
 */
export async function AccountLinks({ variant }: { variant: Variant }) {
  const user = await getCurrentUser();
  const links: NavLink[] = !user
    ? guestLinks
    : user.role === "admin"
      ? [
          { label: "ניהול", href: "/admin" },
          { label: "החשבון שלי", href: "/account" },
        ]
      : [
          { label: "הלמידה שלי", href: "/learn" },
          { label: "החשבון שלי", href: "/account" },
        ];
  return <LinkList links={links} variant={variant} />;
}

function LinkList({ links, variant }: { links: NavLink[]; variant: Variant }) {
  return (
    <>
      {links.map((link) => (
        <Link key={link.href} href={link.href} className={classes[variant]}>
          {link.label}
        </Link>
      ))}
    </>
  );
}
