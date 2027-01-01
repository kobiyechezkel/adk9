import { expect, test } from "@playwright/test";

test("the home page leads a new visitor to registration and back to the lesson picker", async ({ page }) => {
  await page.goto("/");
  const start = page.locator("section").first().getByRole("link", { name: "להתחיל עכשיו עם 5 שיעורים חינם" });
  await expect(start).toBeVisible();
  await start.click();
  await expect(page).toHaveURL("/register?next=%2Ffree");
  await expect(page.locator('input[name="next"]')).toHaveValue("/free");
});

test("a guest sees how the trial works and no pick buttons", async ({ page }) => {
  await page.goto("/free");
  await expect(page.getByRole("link", { name: "להרשמה ולבחירת שיעורים" })).toHaveAttribute("href", "/register?next=%2Ffree");
  await expect(page.getByRole("button", { name: /לבחירת השיעור/ })).toHaveCount(0);
});
