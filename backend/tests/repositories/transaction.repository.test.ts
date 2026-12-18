import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TransactionRepository } from "../../src/repositories/transaction.repository";
import { calls, createSupabaseMock } from "../helpers/supabaseMock";

const row = {
  id: "transaction", user_id: "user", date: "2026-09-10", month_year: "2026-09",
  description: "Coffee", amount: "5.25", currency: "CAD", category_id: "food", type: "expense",
  merchant_name: null, source: "manual", is_recurring: false, tags: null, original_description: null,
  created_at: "created", updated_at: "updated", categories: { id: "food", name: "Food" },
};

describe("TransactionRepository", () => {
  beforeEach(() => vi.useRealTimers());

  it("lists and maps categorized transactions without filters", async () => {
    const mock = createSupabaseMock([{ data: [row] }]);
    const result = await new TransactionRepository(mock.db as unknown as SupabaseClient).listByUser("user");
    expect(result[0]).toEqual({
      id: "transaction", userId: "user", date: "2026-09-10", monthYear: "2026-09", description: "Coffee",
      amount: 5.25, currency: "CAD", categoryId: "food", category: "Food",
      categoryPath: [{ id: "food", name: "Food" }], type: "expense", merchantName: null,
      source: "manual", isRecurring: false, tags: [], originalDescription: null, createdAt: "created", updatedAt: "updated",
    });
  });

  it("applies month and expense-family filters", async () => {
    const mock = createSupabaseMock([{ data: [] }]);
    await new TransactionRepository(mock.db as unknown as SupabaseClient).listByUser("user", { month: "2026-09", type: "expense" });
    expect(calls(mock.builders[0], "eq")).toContainEqual(["month_year", "2026-09"]);
    expect(calls(mock.builders[0], "in")).toContainEqual(["type", ["expense", "expense_refund"]]);
  });

  it("applies an exact non-expense type filter", async () => {
    const mock = createSupabaseMock([{ data: [] }]);
    await new TransactionRepository(mock.db as unknown as SupabaseClient).listByUser("user", { type: "income" });
    expect(calls(mock.builders[0], "eq")).toContainEqual(["type", "income"]);
  });

  it("lists yearly, date-range, and selected-month transactions", async () => {
    const mock = createSupabaseMock([{ data: [] }, { data: [] }, { data: [] }]);
    const repo = new TransactionRepository(mock.db as unknown as SupabaseClient);
    await repo.listByYear("user", 2026);
    await repo.listByDateRange("user", "2026-04-01", "2026-05-01");
    await repo.listByMonths("user", ["2026-08", "2026-09"]);
    expect(calls(mock.builders[0], "gte")).toContainEqual(["month_year", "2026-01"]);
    expect(calls(mock.builders[0], "lte")).toContainEqual(["month_year", "2026-12"]);
    expect(calls(mock.builders[1], "gte")).toContainEqual(["date", "2026-04-01"]);
    expect(calls(mock.builders[1], "lte")).toContainEqual(["date", "2026-05-01"]);
    expect(calls(mock.builders[2], "in")).toContainEqual(["month_year", ["2026-08", "2026-09"]]);
  });

  it("does not query when no months are requested", async () => {
    const mock = createSupabaseMock([]);
    await expect(new TransactionRepository(mock.db as unknown as SupabaseClient).listByMonths("user", [])).resolves.toEqual([]);
    expect(mock.from).not.toHaveBeenCalled();
  });

  it("reads all pages of a date range", async () => {
    const firstPage = Array.from({ length: 500 }, (_, i) => ({ ...row, id: String(i) }));
    const mock = createSupabaseMock([{ data: firstPage }, { data: [{ ...row, id: "last" }] }]);
    const result = await new TransactionRepository(mock.db as unknown as SupabaseClient).listByDateRange("user", "2023-01-01", "2026-12-31");
    expect(result).toHaveLength(501);
    expect(result[500].id).toBe("last");
    expect(calls(mock.builders[1], "range")).toEqual([[500, 999]]);
    expect(calls(mock.builders[1], "order")).toContainEqual(["id", { ascending: true }]);
  });

  it("creates with derived month and defaults", async () => {
    const uncategorized = { ...row, category_id: null, categories: null, tags: ["one"] };
    const mock = createSupabaseMock([{ data: uncategorized }]);
    const repo = new TransactionRepository(mock.db as unknown as SupabaseClient);
    const result = await repo.create("user", { date: "2026-08-31", description: "Thing", amount: 9 });
    expect(result).toMatchObject({ category: "Uncategorized", categoryPath: [], tags: ["one"] });
    expect(calls(mock.builders[0], "insert")[0][0]).toEqual({
      user_id: "user", date: "2026-08-31", month_year: "2026-08", description: "Thing", amount: 9,
      currency: "CAD", category_id: null, type: "expense", merchant_name: null, source: "manual",
      is_recurring: false, tags: [], original_description: null,
    });
  });

  it("honors all explicit create fields", async () => {
    const mock = createSupabaseMock([{ data: { ...row, type: "expense_refund" } }]);
    await new TransactionRepository(mock.db as unknown as SupabaseClient).create("user", {
      date: "2026-09-01", monthYear: "2026-08", description: "Return", amount: 10, currency: "USD",
      categoryId: "food", type: "expense_refund", merchantName: "Store", source: "import",
      isRecurring: true, tags: ["refund"], originalDescription: "RETURN",
    });
    expect(calls(mock.builders[0], "insert")[0][0]).toEqual(expect.objectContaining({
      month_year: "2026-08", currency: "USD", type: "expense_refund", merchant_name: "Store",
      source: "import", is_recurring: true, tags: ["refund"], original_description: "RETURN",
    }));
  });

  it("finds transactions or returns null", async () => {
    const mock = createSupabaseMock([{ data: row }, { data: null }]);
    const repo = new TransactionRepository(mock.db as unknown as SupabaseClient);
    await expect(repo.findById("user", "transaction")).resolves.toMatchObject({ id: "transaction" });
    await expect(repo.findById("user", "missing")).resolves.toBeNull();
  });

  it("updates every supported field without inventing omitted values", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-20T12:00:00Z"));
    const mock = createSupabaseMock([{ data: row }]);
    const repo = new TransactionRepository(mock.db as unknown as SupabaseClient);
    await repo.update("user", "transaction", {
      date: "2026-09-11", monthYear: "2026-09", description: "Latte", amount: 6, currency: "USD",
      categoryId: null, type: "income", merchantName: "Cafe", source: "edit", isRecurring: true,
      tags: ["coffee"], originalDescription: "LATTE",
    });
    expect(calls(mock.builders[0], "update")[0][0]).toEqual({
      updated_at: "2026-09-20T12:00:00.000Z", date: "2026-09-11", month_year: "2026-09",
      description: "Latte", amount: 6, currency: "USD", category_id: null, type: "income",
      merchant_name: "Cafe", source: "edit", is_recurring: true, tags: ["coffee"], original_description: "LATTE",
    });
  });

  it("updates only the timestamp for an empty patch and deletes by owner", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-20T12:00:00Z"));
    const mock = createSupabaseMock([{ data: row }, { data: null }]);
    const repo = new TransactionRepository(mock.db as unknown as SupabaseClient);
    await repo.update("user", "transaction", {});
    await repo.delete("user", "transaction");
    expect(calls(mock.builders[0], "update")[0][0]).toEqual({ updated_at: "2026-09-20T12:00:00.000Z" });
    expect(calls(mock.builders[1], "delete")).toHaveLength(1);
    expect(calls(mock.builders[1], "eq")).toEqual([["user_id", "user"], ["id", "transaction"]]);
  });
});
