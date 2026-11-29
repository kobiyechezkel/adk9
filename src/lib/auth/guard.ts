/** Areas that need a signed-in user. The proxy sends guests to the login page; pages check again on the server. */
const GUARDED_PREFIXES = ["/learn", "/account", "/checkout", "/admin"];

export function isGuardedPath(pathname: string): boolean {
  return GUARDED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** `/login?next=<the page they asked for>`, query string included. */
export function loginRedirectPath(pathname: string, search = ""): string {
  return `/login?next=${encodeURIComponent(pathname + search)}`;
}
