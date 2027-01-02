import { expect, test, type Page } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/",
  "/about",
  "/articles",
  "/free",
  "/student-stories",
  "/courses",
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
    await expect(bar.getByRole("link", { name: "להתחיל עכשיו עם 5 שיעורים חינם" })).toBeInViewport();
    await expect(bar.getByRole("link")).toHaveCount(1);
    // Every other page keeps the two doors in the bar.
    await page.goto("/courses");
    await expect(bar.getByRole("link", { name: "לבדיקת התאמה לאילוף" })).toBeInViewport();
    await expect(bar.getByRole("link", { name: "לצפייה בקורסים" })).toBeInViewport();
  }
});

test("from lg the header morphs into an inset bar once scrolled, and back at the top", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("html");
  // The panel morphs; the <header> slot around it keeps its size.
  const header = page.locator(".site-header-panel");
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

test("the scroll state never moves the page, so it cannot flicker near the top", async ({ page }) => {
  await page.goto("/");
  const mainOffset = () => page.evaluate(() => Math.round(document.querySelector("main")!.getBoundingClientRect().top + window.scrollY));
  const before = await mainOffset();
  // Step slowly through the trigger, as a trackpad does, and record the state at each step.
  const states: boolean[] = [];
  for (let y = 0; y <= 60; y += 4) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(240);
    states.push(await page.evaluate(() => document.documentElement.hasAttribute("data-scrolled")));
    // The page under the header stays where it was, and the scroll position stays where we put it.
    expect(await mainOffset()).toBe(before);
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(y);
  }
  // One clean flip: unscrolled, then scrolled, never back and forth.
  const flips = states.filter((s, i) => i > 0 && s !== states[i - 1]).length;
  expect(flips).toBe(1);
  // Holding just past the trigger, the state stays put.
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.documentElement.hasAttribute("data-scrolled"))).toBe(true);
  }
});

test("scrolling back to the top flips the state exactly once, without moving the page", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo({ top: 60, behavior: "instant" }));
  await expect(page.locator("html")).toHaveAttribute("data-scrolled", "");
  const mainOffset = () => page.evaluate(() => Math.round(document.querySelector("main")!.getBoundingClientRect().top + window.scrollY));
  const before = await mainOffset();
  const states: boolean[] = [];
  for (let y = 60; y >= 0; y -= 4) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(240);
    states.push(await page.evaluate(() => document.documentElement.hasAttribute("data-scrolled")));
    expect(await mainOffset()).toBe(before);
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(y);
  }
  expect(states.filter((s, i) => i > 0 && s !== states[i - 1]).length).toBe(1);
});

test("a page opened mid-scroll shows its bar in place, without playing the morph", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo({ top: 800, behavior: "instant" }));
  await expect(page.locator("html")).toHaveAttribute("data-scrolled", "");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-scrolled", "");
  // No transition runs on the panel, its bar or the logo badge after the reload.
  const running = await page.evaluate(() =>
    document.getAnimations().filter((a) => {
      const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
      return target?.closest(".site-header-panel");
    }).length,
  );
  expect(running).toBe(0);
  await expect(page.locator("html")).toHaveAttribute("data-scroll-ready", "");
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
  await expect(drawer.getByRole("link", { name: "כל הקורסים" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page.getByRole("button", { name: "פתיחת תפריט" })).toBeFocused();
  // Closed, the drawer's links are out of the tab order (visibility, not just opacity).
  await expect(drawer.getByRole("link", { name: "כל הקורסים" })).toHaveCount(0);
});

// Articles: e2e/articles.spec.ts checks the nav item against what is published.
test("stories stay out of the nav until content is published", async ({ page }) => {
  await page.goto("/");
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
