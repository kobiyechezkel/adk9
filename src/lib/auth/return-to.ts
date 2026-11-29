/** Internal areas a user may be sent back to after signing in. Auth pages are left out on purpose (no loops). */
const ALLOWED_PREFIXES = [
  "/learn",
  "/account",
  "/checkout",
  "/admin",
  "/courses",
  "/free",
  "/training-assessment",
  "/articles",
  "/student-stories",
  "/about",
  "/contact",
  "/plans",
];

const FAKE_ORIGIN = "http://return-to.invalid";

/**
 * Returns `raw` only when it is a same-site path in an allowed area, otherwise `fallback`.
 * Blocks open redirects: absolute and protocol-relative URLs, backslashes, control
 * characters, and dot-segment tricks (`/learn/../x` is resolved before the check).
 */
export function safeReturnTo(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return fallback;

  let url: URL;
  try {
    url = new URL(raw, FAKE_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== FAKE_ORIGIN) return fallback;

  const { pathname } = url;
  const allowed = ALLOWED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  return allowed ? pathname + url.search : fallback;
}
