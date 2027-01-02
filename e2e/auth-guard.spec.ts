import { expect, test } from "@playwright/test";

// Guests (no session cookie) are sent from guarded areas to the login page, with the page they asked for in `next`.
const GUARDED = ["/learn", "/account", "/account/purchases", "/checkout/x", "/checkout/result?order=x", "/admin", "/admin/courses", "/admin/leads?page=2", "/admin/courses/x/lessons/y", "/admin/articles", "/admin/articles/x/preview"];

for (const path of GUARDED) {
  test(`a guest is sent from ${path} to /login?next=`, async ({ page }) => {
    await page.goto(path);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("next")).toBe(path);
  });
}

test("the redirect is a private, uncached response", async ({ request }) => {
  const res = await request.get("/account", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toContain("/login?next=%2Faccount");
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test("public pages and look-alike paths are not redirected", async ({ page }) => {
  for (const path of ["/", "/courses", "/login"]) {
    await page.goto(path);
    expect(new URL(page.url()).pathname).toBe(path);
  }
});
