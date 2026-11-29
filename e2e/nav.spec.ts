import { expect, test, type Page } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/",
  "/about",
  "/articles",
  "/free",
  "/student-stories",
  "/courses",
  "/courses/puppy-training",
  "/contact",
  "/training-assessment",
  "/privacy",
  "/terms",
  "/plans",
  "/register",
  "/login",
];

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1280;

test("both primary actions are reachable with the menu closed", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("section").first();
  await expect(hero.getByRole("link", { name: "לבדיקת התאמה לאילוף" })).toBeVisible();
  await expect(hero.getByRole("link", { name: "לצפייה בקורסים" })).toBeVisible();

  if (isDesktop(page)) {
    // From xl up the header carries both doors.
    await expect(page.getByTestId("header-cta")).toHaveAttribute("href", "/training-assessment");
    await expect(page.getByTestId("header-courses")).toHaveAttribute("href", "/courses");
    await expect(page.getByTestId("header-cta")).toBeVisible();
    await expect(page.getByTestId("header-courses")).toBeVisible();
  } else {
    // On mobile the bottom bar takes over once the hero tabs scroll away.
    const bar = page.getByTestId("sticky-doors");
    // The letter from Kobi has no tab fringe of its own, so the bar must show there.
    await page.locator("#about-title").scrollIntoViewIfNeeded();
    await expect(bar.getByRole("link", { name: "לבדיקת התאמה לאילוף" })).toBeInViewport();
    await expect(bar.getByRole("link", { name: "לצפייה בקורסים" })).toBeInViewport();
  }
});

test("from lg the header morphs into an inset bar once scrolled, and back at the top", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("html");
  const header = page.locator("header");
  const box = () => header.evaluate((e) => ({ w: e.getBoundingClientRect().width, top: e.getBoundingClientRect().top }));
  const vw = page.viewportSize()!.width;
  await expect(root).not.toHaveAttribute("data-scrolled", /.*/);
  expect((await box()).w).toBe(vw);

  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  await expect(root).toHaveAttribute("data-scrolled", "");
  // Glass once scrolled: the bar blurs what is behind it.
  await expect.poll(() => header.evaluate((e) => getComputedStyle(e).backdropFilter)).not.toBe("none");
  if (vw >= 1024) {
    // Inset: narrower than the viewport, lifted off the top edge. Wait out the 220ms transition.
    await expect.poll(async () => (await box()).w).toBeLessThan(vw);
    await expect.poll(async () => (await box()).top).toBeGreaterThanOrEqual(16);
    if (isDesktop(page)) {
      await expect(page.getByTestId("header-cta")).toBeVisible();
      await expect(page.getByTestId("header-courses")).toBeVisible();
    }
  } else {
    // Mobile keeps the full-width bar.
    expect((await box()).w).toBe(vw);
  }

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(root).not.toHaveAttribute("data-scrolled", /.*/);
  await expect.poll(async () => (await box()).w).toBe(vw);
  await expect.poll(() => header.evaluate((e) => getComputedStyle(e).backdropFilter)).toBe("none");
});

test("sticky bar steps aside over on-page tabs and while the drawer is open", async ({ page }) => {
  test.skip(isDesktop(page), "mobile only");
  await page.goto("/");
  const bar = page.getByTestId("sticky-doors");

  // Over the closing notice its own tab pair is on screen: no second pair in the bar.
  await page.locator("#closing-title").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(bar).toHaveAttribute("inert", "");

  // Mid-page the bar is back; opening the drawer moves it out of the way.
  await page.locator("#about-title").scrollIntoViewIfNeeded();
  await expect(bar).not.toHaveAttribute("inert", "");
  await page.getByRole("button", { name: "פתיחת תפריט" }).click();
  await expect(bar).toBeHidden();
  await expect(page.locator("#nav-drawer").getByRole("link", { name: "התחברות" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(bar).toBeVisible();
});

test("desktop dropdowns open with the keyboard and close with Escape", async ({ page }) => {
  test.skip(!isDesktop(page), "desktop only");
  await page.goto("/");
  for (const name of ["אודות", "התנסות חינם", "קורסים ותוכניות"]) {
    const trigger = page.getByRole("button", { name });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = page.locator(`#${await trigger.getAttribute("aria-controls")}`);
    await expect(menu).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(menu.getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test("mobile drawer opens and closes with Escape, returning focus", async ({ page }) => {
  test.skip(isDesktop(page), "mobile only");
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "פתיחת תפריט" });
  await toggle.click();
  const drawer = page.locator("#nav-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "קורס גורים" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page.getByRole("button", { name: "פתיחת תפריט" })).toBeFocused();
  // Closed, the drawer's links are out of the tab order (visibility, not just opacity).
  await expect(drawer.getByRole("link", { name: "קורס גורים" })).toHaveCount(0);
});

test("articles and stories stay out of the nav until content is published", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('header a[href="/articles"]')).toHaveCount(0);
  await expect(page.locator('header a[href="/student-stories"]')).toHaveCount(0);
  await expect(page.locator('header a[href="/plans"]')).toHaveCount(2); // desktop + drawer
});

test("every header and footer link resolves", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page
    .locator('header a[href^="/"], footer a[href^="/"]')
    .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href")!.split("#")[0]))]);
  expect(hrefs.length).toBeGreaterThan(5);
  for (const href of hrefs) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
  }
});

test("anchor targets exist", async ({ page }) => {
  await page.goto("/about#method");
  await expect(page.locator("#method")).toBeVisible();
  await page.goto("/free#lessons");
  await expect(page.locator("#lessons")).toBeVisible();
});

for (const route of PUBLIC_ROUTES) {
  test(`${route} has one h1 and no horizontal overflow`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
