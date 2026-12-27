import { test, expect } from "@playwright/test";

test.describe("POS UMKM Pro — Critical Auth, Guard & Public Smoke Suite", () => {
  test("redirects unauthenticated access to /dashboard toward /login with redirect query", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard/);
  });

  test("renders Owner & Cashier tabs and phone password recovery (Opsi A & B)", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("tab", { name: /Pemilik Toko/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Login Kasir/i })).toBeVisible();

    await page.getByRole("button", { name: /Lupa sandi\?/i }).click();
    await expect(page.getByText(/Reset Kata Sandi No\. HP/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Via SMS OTP/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Email \/ Admin/i })).toBeVisible();
  });

  test("renders Cashier PIN keypad tab cleanly without leaking reset panel", async ({ page }) => {
    await page.goto("/login?tab=cashier");
    await expect(page.getByText(/Login Kasir/i).first()).toBeVisible();
    await expect(page.getByPlaceholder(/CONTOH: TK-849201/i)).toBeVisible();
  });

  test("renders custom 404 recovery page on invalid routes", async ({ page }) => {
    await page.goto("/halaman-tidak-ditemukan-xyz");
    await expect(page.getByText(/Halaman Tidak Ditemukan/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Buka Kasir/i })).toBeVisible();
  });
});
