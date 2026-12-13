import { expect, test } from "@playwright/test";

// Guest view of the public catalog. Reads the hosted DB as anon; no test publishes data,
// so each check holds whether or not a course is published.

test("/courses lists published courses or shows the empty state", async ({ page }) => {
  const res = await page.goto("/courses");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "הקורסים" })).toBeVisible();
  const rows = page.locator("main ul li a[href^='/courses/']");
  const empty = page.getByText("הקורסים בהכנה ויעלו לכאן בקרוב.");
  await expect(rows.first().or(empty)).toBeVisible();
});

// Under Cache Components the shell starts a 200 before the slug is checked (decisions.md #26):
// an unknown course shows the not-found screen and noindex instead of a 404 status.
for (const path of ["/courses/unknown-slug", "/courses/Not_A_Slug"]) {
  test(`${path} shows the not-found screen with noindex`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "העמוד לא נמצא" })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
}
