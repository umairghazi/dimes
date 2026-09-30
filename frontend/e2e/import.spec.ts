import { expect, test } from "@playwright/test";
import { mockFinanceApi, mockSupabase, signIn } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockSupabase(page);
  await mockFinanceApi(page);
  await signIn(page);
});

test("pasted sheet rows are previewed and imported", async ({ page }) => {
  await page.locator('a[href="/import"]').click();
  await expect(page.getByRole("heading", { name: "Paste transactions" })).toBeVisible();
  await page.getByRole("textbox").fill("Date\tDescription\tAmount\tCategory\n01 Sep 26\tFood Basics\t57.13\tGroceries\n02 Sep 26\tPCC24\t535.00\tHome - Maintenance Fee");

  await expect(page.getByText("2 valid rows ready")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Food Basics" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Home - Maintenance Fee" })).toBeVisible();
  await page.getByRole("button", { name: "Import rows" }).click();
  await expect(page.getByText(/Processed 2 rows\. Imported 2 transactions/)).toBeVisible();
});
