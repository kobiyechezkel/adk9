import { expect, test } from "@playwright/test";

// The auth sheets render, label every field and validate on the server. No real sign-in here:
// these checks stop at server-side validation, before any call to Supabase.

const PAGES = [
  { path: "/login", title: "התחברות", fields: ["אימייל", "סיסמה"], submit: "להתחברות" },
  { path: "/register", title: "הרשמה", fields: ["שם מלא", "אימייל", "סיסמה"], submit: "ליצירת החשבון" },
  { path: "/forgot-password", title: "איפוס סיסמה", fields: ["אימייל"], submit: "לשליחת קישור" },
  { path: "/reset-password", title: "סיסמה חדשה", fields: ["סיסמה חדשה", "שוב את הסיסמה החדשה"], submit: "לשמירת הסיסמה" },
];

for (const p of PAGES) {
  test(`${p.path} shows one titled sheet with labelled fields and no overflow`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
    for (const label of p.fields) await expect(page.getByLabel(label, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: p.submit })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("an empty login explains what is missing, field by field", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "להתחברות" }).click();
  await expect(page.getByText("צריך כתובת אימייל תקינה")).toBeVisible();
  await expect(page.getByText("צריך סיסמה")).toBeVisible();
  await expect(page.getByLabel("אימייל", { exact: true })).toHaveAttribute("aria-invalid", "true");
});

test("register without consent keeps what was typed and asks for consent", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("שם מלא").fill("ישראל ישראלי");
  await page.getByLabel("אימייל", { exact: true }).fill("israel@example.com");
  await page.getByLabel("סיסמה", { exact: true }).fill("long-enough-1");
  await page.getByRole("button", { name: "ליצירת החשבון" }).click();
  await expect(page.getByText("צריך לאשר את תנאי השימוש")).toBeVisible();
  await expect(page.getByLabel("אימייל", { exact: true })).toHaveValue("israel@example.com");
  await expect(page.getByLabel("שם מלא")).toHaveValue("ישראל ישראלי");
});

test("switching from login to register keeps the return destination", async ({ page }) => {
  await page.goto("/login?next=%2Faccount");
  await expect(page.getByRole("link", { name: "להרשמה" })).toHaveAttribute("href", "/register?next=%2Faccount");
});

test("the password can be shown and hidden", async ({ page }) => {
  await page.goto("/login");
  const password = page.getByLabel("סיסמה", { exact: true });
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "הצגת הסיסמה" }).click();
  await expect(password).toHaveAttribute("type", "text");
});

test("an expired email link explains itself on the login sheet", async ({ page }) => {
  await page.goto("/login?error=link");
  await expect(page.getByRole("alert").filter({ hasText: "הקישור כבר לא תקף" })).toBeVisible();
});

test("task screens carry neither door pair, so nothing covers the form", async ({ page }) => {
  await page.goto("/register");
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  await expect(page.getByTestId("sticky-doors")).toBeHidden();
  await expect(page.getByTestId("header-cta")).toBeHidden();
  await expect(page.getByRole("button", { name: "ליצירת החשבון" })).toBeInViewport();
});
