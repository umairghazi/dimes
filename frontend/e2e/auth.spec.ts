import { expect, test } from "@playwright/test";
import { mockFinanceApi, mockSupabase, signIn } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockSupabase(page);
  await mockFinanceApi(page);
});

test("protected pages redirect signed-out users", async ({ page }) => {
  await page.goto("/ledger");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("a user can sign in, navigate, and sign out", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.locator('a[href="/ledger"]').click();
  await expect(page).toHaveURL(/\/ledger$/);
  await expect(page.getByRole("heading", { name: "Ledger" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
