import { beforeEach, describe, expect, it, vi } from "vitest";
import { MonthlySummaryService } from "../../src/services/monthlySummary.service";
import type { TransactionRepository } from "../../src/repositories/transaction.repository";
import type { MonthlyPlanRepository } from "../../src/repositories/monthlyPlan.repository";
import type { MonthlyBalanceRepository } from "../../src/repositories/monthlyBalance.repository";
import type { CategoryRepository } from "../../src/repositories/category.repository";
import { category, transaction } from "../helpers/fixtures";

describe("MonthlySummaryService", () => {
  const transactions = {
    listByUser: vi.fn(), listByYear: vi.fn(), listByDateRange: vi.fn(),
  };
  const plans = { listByMonth: vi.fn(), upsert: vi.fn(), delete: vi.fn() };
  const balances = { getByMonth: vi.fn(), listByYear: vi.fn(), upsert: vi.fn() };
  const categories = { listByUser: vi.fn() };
  let service: MonthlySummaryService;

  beforeEach(() => {
    vi.resetAllMocks();
    balances.listByYear.mockResolvedValue([]);
    service = new MonthlySummaryService(
      transactions as unknown as TransactionRepository,
      plans as unknown as MonthlyPlanRepository,
      balances as unknown as MonthlyBalanceRepository,
      categories as unknown as CategoryRepository,
    );
  });

  it("loads a monthly summary concurrently", async () => {
    const rows = [transaction()];
    const monthlyPlans = [{ id: "plan" }];
    const balance = { id: "balance" };
    transactions.listByUser.mockResolvedValue(rows);
    plans.listByMonth.mockResolvedValue(monthlyPlans);
    balances.getByMonth.mockResolvedValue(balance);
    await expect(service.get("user", "2026-09")).resolves.toEqual({ transactions: rows, plans: monthlyPlans, balance });
  });

  it("delegates plan and balance operations", async () => {
    plans.listByMonth.mockResolvedValue([]);
    plans.upsert.mockResolvedValue({ id: "plan" });
    plans.delete.mockResolvedValue(undefined);
    balances.getByMonth.mockResolvedValue(null);
    balances.upsert.mockResolvedValue({ id: "balance" });
    const plan = { monthYear: "2026-09", categoryName: "Food", type: "expense" as const, plannedAmount: 100 };
    const balance = { monthYear: "2026-09", startingBalance: 1000 };
    await service.listPlans("user", "2026-09");
    await service.upsertPlan("user", plan);
    await service.deletePlan("user", "plan");
    await service.getBalance("user", "2026-09");
    await service.upsertBalance("user", balance);
    expect(plans.upsert).toHaveBeenCalledWith("user", plan);
    expect(plans.delete).toHaveBeenCalledWith("user", "plan");
    expect(balances.upsert).toHaveBeenCalledWith("user", balance);
  });

  it("copies December plans into January across the year boundary", async () => {
    plans.listByMonth.mockResolvedValue([{
      categoryId: "food", categoryName: "Food", type: "expense", plannedAmount: 250,
      currency: "CAD", carryForward: true,
    }]);
    plans.upsert.mockResolvedValue({ id: "copied" });

    await service.copyPreviousPlans("user", "2027-01");

    expect(plans.listByMonth).toHaveBeenCalledWith("user", "2026-12");
    expect(plans.upsert).toHaveBeenCalledWith("user", {
      monthYear: "2027-01", categoryId: "food", categoryName: "Food", type: "expense",
      plannedAmount: 250, currency: "CAD", carryForward: true,
    });
  });

  it("builds all twelve yearly months and calculates balances, refunds, and totals", async () => {
    transactions.listByYear.mockResolvedValue([
      transaction({ id: "expense", monthYear: "2026-01", amount: 300, categoryId: "mortgage" }),
      transaction({ id: "refund", monthYear: "2026-02", amount: 50, type: "expense_refund", categoryId: "mortgage" }),
      transaction({ id: "income", monthYear: "2026-02", amount: 1000, type: "income", categoryId: null }),
    ]);
    balances.listByYear.mockResolvedValue([
      { monthYear: "2026-01", startingBalance: 500, endingBalance: 100 },
      { monthYear: "2026-02", startingBalance: 100, endingBalance: null },
    ]);
    categories.listByUser.mockResolvedValue([
      category({ id: "home", name: "Home", path: [{ id: "home", name: "Home" }], hasChildren: true }),
      category({ id: "mortgage", name: "Mortgage", parentId: "home", depth: 1, path: [{ id: "home", name: "Home" }, { id: "mortgage", name: "Mortgage" }] }),
    ]);

    const result = await service.getYear("user", 2026);
    expect(result.months).toHaveLength(12);
    expect(result.months[0]).toMatchObject({ monthYear: "2026-01", monthLabel: "Jan", expenses: 300, income: 0, net: -300, startingBalance: 500, endingBalance: 100 });
    expect(result.months[1]).toMatchObject({ expenses: -50, income: 1000, net: 1050, startingBalance: 100, endingBalance: 1150 });
    expect(result.months[2]).toMatchObject({ startingBalance: null, endingBalance: null });
    expect(result.totals).toEqual({ income: 1000, expenses: 250, net: 750 });
    expect(result.categorySpend).toEqual(expect.arrayContaining([
      expect.objectContaining({ categoryId: "home", amount: 250, count: 2, depth: 0 }),
      expect.objectContaining({ categoryId: "mortgage", amount: 250, count: 2, depth: 1 }),
    ]));
    expect(categories.listByUser).toHaveBeenCalledWith("user", "expense", true);
  });

  it("groups custom ranges, sorts months, and calculates inclusive daily averages", async () => {
    transactions.listByDateRange.mockResolvedValue([
      transaction({ id: "may-income", date: "2026-05-01", monthYear: "2026-05", type: "income", amount: 500 }),
      transaction({ id: "apr-expense", date: "2026-04-01", monthYear: "2026-04", amount: 120, categoryId: "home" }),
      transaction({ id: "apr-refund", date: "2026-04-03", monthYear: "2026-04", type: "expense_refund", amount: 20, categoryId: "home" }),
    ]);
    categories.listByUser.mockResolvedValue([category({ id: "home", name: "Home" })]);
    balances.listByYear.mockResolvedValue([
      { monthYear: "2026-04", startingBalance: 50, endingBalance: null },
      { monthYear: "2026-05", startingBalance: -50, endingBalance: 500 },
    ]);
    const result = await service.getRange("user", "2026-04-01", "2026-05-01");
    expect(result.days).toBe(31);
    expect(result.transactionCount).toBe(3);
    expect(result.months[0]).toMatchObject({ startingBalance: 50, endingBalance: -50 });
    expect(result.months[1]).toMatchObject({ startingBalance: -50, endingBalance: null });
    expect(result.totals).toEqual({ income: 500, expenses: 100, net: 400, averageDailySpend: 100 / 31 });
    expect(result.months).toEqual([
      expect.objectContaining({ monthYear: "2026-04", monthLabel: "Apr 2026", income: 0, expenses: 100, net: -100, transactionCount: 2 }),
      expect.objectContaining({ monthYear: "2026-05", monthLabel: "May 2026", income: 500, expenses: 0, net: 500, transactionCount: 1 }),
    ]);
  });

  it("groups missing and unknown categories as Uncategorized", async () => {
    transactions.listByDateRange.mockResolvedValue([
      transaction({ id: "none", categoryId: null, amount: 10 }),
      transaction({ id: "deleted", categoryId: "unknown", amount: 20 }),
      transaction({ id: "income", type: "income", amount: 100 }),
    ]);
    categories.listByUser.mockResolvedValue([]);
    const result = await service.getRange("user", "2026-09-10", "2026-09-10");
    expect(result.categorySpend).toEqual([
      expect.objectContaining({ categoryId: null, categoryName: "Uncategorized", amount: 30, count: 2, depth: 0 }),
    ]);
  });

  it("sorts equal category totals alphabetically", async () => {
    transactions.listByDateRange.mockResolvedValue([
      transaction({ id: "z", categoryId: "z", amount: 10 }),
      transaction({ id: "a", categoryId: "a", amount: 10 }),
    ]);
    categories.listByUser.mockResolvedValue([
      category({ id: "z", name: "Zulu" }), category({ id: "a", name: "Alpha" }),
    ]);
    const result = await service.getRange("user", "2026-09-01", "2026-09-30");
    expect(result.categorySpend.map((row) => row.categoryName)).toEqual(["Alpha", "Zulu"]);
  });

  it("returns a zeroed empty range", async () => {
    transactions.listByDateRange.mockResolvedValue([]);
    categories.listByUser.mockResolvedValue([]);
    const result = await service.getRange("user", "2026-09-01", "2026-09-01");
    expect(result).toMatchObject({ days: 1, transactionCount: 0, totals: { income: 0, expenses: 0, net: 0, averageDailySpend: 0 }, months: [], categorySpend: [] });
  });
});
