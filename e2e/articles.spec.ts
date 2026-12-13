import { expect, test } from "@playwright/test";

// Guest view of the articles. Reads the hosted DB as anon; no test publishes data, so each check holds
// whether or not an article is published.

test("/articles lists published articles or shows the empty state, and the nav item matches", async ({ page }) => {
  const res = await page.goto("/articles");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "מאמרים" })).toBeVisible();
  const rows = page.locator("main ul li a[href^='/articles/']");
  const empty = page.getByText("המאמרים בכתיבה ויעלו לכאן בקרוב.");
  await expect(rows.first().or(empty)).toBeVisible();
  // The nav shows "מאמרים" only once one is published (CLAUDE.md).
  const published = await rows.count();
  const navLinks = page.locator('header a[href="/articles"]');
  if (published) await expect(navLinks.first()).toBeAttached();
  else await expect(navLinks).toHaveCount(0);
});

// Under Cache Components the shell starts a 200 before the slug is checked (decisions.md #26).
for (const path of ["/articles/unknown-slug", "/articles/Not_A_Slug"]) {
  test(`${path} shows the not-found screen with noindex`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "העמוד לא נמצא" })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
}

test("robots.txt keeps private areas out and points to an absolute sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  for (const path of ["/admin", "/learn", "/account", "/checkout"]) expect(body).toContain(`Disallow: ${path}`);
  expect(body).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
});

test("sitemap.xml lists the public routes with absolute URLs and no private ones", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toMatch(/<loc>https?:\/\/[^<]+\/courses<\/loc>/);
  expect(body).not.toMatch(/\/(admin|learn|account|checkout)/);
});
