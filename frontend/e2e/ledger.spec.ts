import { expect, test } from "@playwright/test";
import { mockFinanceApi, mockSupabase, signIn } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockSupabase(page);
  await mockFinanceApi(page);
  await signIn(page);
});

test("ledger loads expense and income data and creates an expense", async ({ page }) => {
  await page.locator('a[href="/ledger"]').click();
  await expect(page.getByRole("heading", { name: "Ledger" })).toBeVisible();
  await expect(page.locator('input[value="Costco"]')).toBeVisible();
  await expect(page.locator('input[value="Salary"]')).toBeVisible();
  await expect(page.getByText("$57", { exact: true })).toBeVisible();
  await expect(page.getByText("$4,869", { exact: true })).toBeVisible();

  const expenses = page.getByRole("table").first();
  await expenses.getByPlaceholder("Add description").fill("FreshCo");
  await expenses.getByPlaceholder("0.00").fill("42.50");
  await expenses.getByRole("button", { name: "Add row" }).click();
  await expect(page.locator('input[value="FreshCo"]')).toBeVisible();
});
