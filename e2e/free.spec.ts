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

test("the doors follow the visitor through link navigation, not only full loads", async ({ page }) => {
  const mobile = (page.viewportSize()?.width ?? 0) < 1280;
  const doors = mobile ? page.getByTestId("sticky-doors") : page.locator(".header-doors");
  const pair = async () => {
    await expect(doors.getByRole("link", { name: "לבדיקת התאמה לאילוף" })).toBeVisible();
    await expect(doors.getByRole("link", { name: "לצפייה בקורסים" })).toBeVisible();
    await expect(doors.getByRole("link")).toHaveCount(2);
  };
  // Next keeps the home page in the DOM, hidden: its free start must not hold on to the bar.
  await page.goto("/");
  await page.locator("section").first().getByRole("link", { name: "לצפייה בקורסים" }).click();
  await expect(page).toHaveURL("/courses");
  await pair();

  await page.goto("/free");
  await pair();
  // A hidden sign-in page must not take the doors away from the next page.
  await page.getByRole("link", { name: "כבר יש לי חשבון" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(doors).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL("/free");
  await pair();
});
