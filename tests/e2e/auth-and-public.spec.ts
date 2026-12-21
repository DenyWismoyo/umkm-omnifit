import { test, expect } from "@playwright/test";

test.describe("Auth Guard & Login Smoke Suite", () => {
  test("redirects unauthenticated access to /dashboard toward /login with redirect query", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard/);
  });

  test("renders Owner & Cashier tabs and phone password recovery flow", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("tab", { name: /Pemilik Toko/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Login Kasir/i })).toBeVisible();

    await page.getByRole("button", { name: /Lupa sandi\?/i }).click();
    await expect(page.getByText(/Reset Kata Sandi No\. HP/i)).toBeVisible();
  });
});
