import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import {
  copyPreviousMonthlyPlans, createCategory, createTransaction, deleteCategory, deleteMonthlyPlan, deleteTransaction,
  getDateRangeSummary, getMonthlyBalance, getSummary, getYearlySummary, importTransactions,
  listCategories, listMonthlyPlans, listTransactions, updateCategory, updateTransaction,
  upsertMonthlyBalance, upsertMonthlyPlan, updateCategorySchema, updateTransactionSchema,
} from "../../src/controllers/finance.controller";

function harness(overrides: Partial<Request> = {}) {
  const transactionService = { list: vi.fn(), create: vi.fn(), importRows: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const categoryService = { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() };
  const monthlySummaryService = {
    get: vi.fn(), getYear: vi.fn(), getRange: vi.fn(), listPlans: vi.fn(), upsertPlan: vi.fn(),
    deletePlan: vi.fn(), copyPreviousPlans: vi.fn(), getBalance: vi.fn(), upsertBalance: vi.fn(),
  };
  const req = {
    query: {}, body: {}, params: {},
    finance: { user: { id: "user", email: "user@example.com" }, transactionService, categoryService, monthlySummaryService },
    ...overrides,
  } as unknown as Request;
  const res = {
    status: vi.fn(), json: vi.fn(), send: vi.fn(),
  } as unknown as Response;
  vi.mocked(res.status).mockReturnValue(res);
  const next = vi.fn() as unknown as NextFunction;
  return { req, res, next, transactionService, categoryService, monthlySummaryService };
}

describe("finance controller", () => {
  beforeEach(() => vi.resetAllMocks());

  it("lists transactions with validated filters", async () => {
    const h = harness({ query: { month: "2026-09", type: "income" } });
    h.transactionService.list.mockResolvedValue([{ id: "one" }]);
    await listTransactions(h.req, h.res, h.next);
    expect(h.transactionService.list).toHaveBeenCalledWith("user", { month: "2026-09", type: "income" });
    expect(h.res.json).toHaveBeenCalledWith({ data: [{ id: "one" }], total: 1 });
  });

  it("creates transactions with normalized defaults", async () => {
    const h = harness({ body: { date: "2026-09-01", description: "  Coffee  ", amount: 5 } });
    h.transactionService.create.mockResolvedValue({ id: "transaction" });
    await createTransaction(h.req, h.res, h.next);
    expect(h.transactionService.create).toHaveBeenCalledWith("user", {
      date: "2026-09-01", description: "Coffee", amount: 5, currency: "CAD", type: "expense",
      source: "manual", isRecurring: false, tags: [],
    });
    expect(h.res.status).toHaveBeenCalledWith(201);
  });

  it("imports validated transaction rows", async () => {
    const rows = [{ date: "2026-09-01", description: "Salary", amount: 100, type: "income" }];
    const h = harness({ body: { rows } });
    h.transactionService.importRows.mockResolvedValue({ processedRows: 1 });
    await importTransactions(h.req, h.res, h.next);
    expect(h.transactionService.importRows).toHaveBeenCalledWith("user", [{ ...rows[0], currency: "CAD" }]);
    expect(h.res.status).toHaveBeenCalledWith(201);
  });

  it("updates without injecting create defaults", async () => {
    const categoryId = "11111111-1111-4111-8111-111111111111";
    expect(updateTransactionSchema.parse({ categoryId })).toEqual({ categoryId });
    expect(updateCategorySchema.parse({ name: "Paycheck" })).toEqual({ name: "Paycheck" });
    const h = harness({ body: { categoryId }, params: { id: "transaction" } });
    h.transactionService.update.mockResolvedValue({ id: "transaction" });
    await updateTransaction(h.req, h.res, h.next);
    expect(h.transactionService.update).toHaveBeenCalledWith("user", "transaction", { categoryId });
    expect(updateCategorySchema.parse({ parentId: null, type: "income", isFixed: true, sortOrder: 2 }))
      .toEqual({ parentId: null, type: "income", isFixed: true, sortOrder: 2 });
  });

  it("deletes a transaction with no response body", async () => {
    const h = harness({ params: { id: "transaction" } });
    await deleteTransaction(h.req, h.res, h.next);
    expect(h.transactionService.delete).toHaveBeenCalledWith("user", "transaction");
    expect(h.res.status).toHaveBeenCalledWith(204);
    expect(h.res.send).toHaveBeenCalled();
  });

  it("lists active or archived categories", async () => {
    const h = harness({ query: { type: "expense", includeArchived: "true" } });
    h.categoryService.list.mockResolvedValue([]);
    await listCategories(h.req, h.res, h.next);
    expect(h.categoryService.list).toHaveBeenCalledWith("user", "expense", true);
  });

  it("defaults archived category listing to false", async () => {
    const h = harness();
    h.categoryService.list.mockResolvedValue([]);
    await listCategories(h.req, h.res, h.next);
    expect(h.categoryService.list).toHaveBeenCalledWith("user", undefined, false);
  });

  it("creates, updates, and archives categories", async () => {
    const create = harness({ body: { name: " Home " } });
    create.categoryService.create.mockResolvedValue({ id: "home" });
    await createCategory(create.req, create.res, create.next);
    expect(create.categoryService.create).toHaveBeenCalledWith("user", { name: "Home", type: "expense", isFixed: false, sortOrder: 0 });
    expect(create.res.status).toHaveBeenCalledWith(201);

    const update = harness({ body: { name: "Housing" }, params: { id: "home" } });
    update.categoryService.update.mockResolvedValue({ id: "home" });
    await updateCategory(update.req, update.res, update.next);
    expect(update.categoryService.update).toHaveBeenCalledWith("user", "home", { name: "Housing" });

    const remove = harness({ params: { id: "home" } });
    await deleteCategory(remove.req, remove.res, remove.next);
    expect(remove.categoryService.delete).toHaveBeenCalledWith("user", "home");
    expect(remove.res.status).toHaveBeenCalledWith(204);
  });

  it("loads monthly, yearly, and custom-range summaries", async () => {
    const monthly = harness({ query: { month: "2026-09" } });
    monthly.monthlySummaryService.get.mockResolvedValue({ month: true });
    await getSummary(monthly.req, monthly.res, monthly.next);
    expect(monthly.monthlySummaryService.get).toHaveBeenCalledWith("user", "2026-09");

    const yearly = harness({ query: { year: "2026" } });
    yearly.monthlySummaryService.getYear.mockResolvedValue({ year: 2026 });
    await getYearlySummary(yearly.req, yearly.res, yearly.next);
    expect(yearly.monthlySummaryService.getYear).toHaveBeenCalledWith("user", 2026);

    const range = harness({ query: { from: "2023-04-01", to: "2026-09-30" } });
    range.monthlySummaryService.getRange.mockResolvedValue({ from: "2026-04-01" });
    await getDateRangeSummary(range.req, range.res, range.next);
    expect(range.monthlySummaryService.getRange).toHaveBeenCalledWith("user", "2023-04-01", "2026-09-30");
  });

  it("lists, upserts, and deletes plans", async () => {
    const list = harness({ query: { month: "2026-09" } });
    list.monthlySummaryService.listPlans.mockResolvedValue([]);
    await listMonthlyPlans(list.req, list.res, list.next);

    const upsert = harness({ body: { monthYear: "2026-09", categoryName: "Food", type: "expense", plannedAmount: 0 } });
    upsert.monthlySummaryService.upsertPlan.mockResolvedValue({ id: "plan" });
    await upsertMonthlyPlan(upsert.req, upsert.res, upsert.next);
    expect(upsert.monthlySummaryService.upsertPlan).toHaveBeenCalledWith("user", {
      monthYear: "2026-09", categoryName: "Food", type: "expense", plannedAmount: 0,
      currency: "CAD", carryForward: false,
    });

    const remove = harness({ params: { id: "plan" } });
    await deleteMonthlyPlan(remove.req, remove.res, remove.next);
    expect(remove.monthlySummaryService.deletePlan).toHaveBeenCalledWith("user", "plan");

    const copy = harness({ body: { month: "2026-10" } });
    copy.monthlySummaryService.copyPreviousPlans.mockResolvedValue([{ id: "copied" }]);
    await copyPreviousMonthlyPlans(copy.req, copy.res, copy.next);
    expect(copy.monthlySummaryService.copyPreviousPlans).toHaveBeenCalledWith("user", "2026-10");
  });

  it("gets and upserts balances", async () => {
    const get = harness({ query: { month: "2026-09" } });
    get.monthlySummaryService.getBalance.mockResolvedValue(null);
    await getMonthlyBalance(get.req, get.res, get.next);
    expect(get.monthlySummaryService.getBalance).toHaveBeenCalledWith("user", "2026-09");

    const put = harness({ body: { monthYear: "2026-09", startingBalance: 0, endingBalance: null } });
    put.monthlySummaryService.upsertBalance.mockResolvedValue({ id: "balance" });
    await upsertMonthlyBalance(put.req, put.res, put.next);
    expect(put.monthlySummaryService.upsertBalance).toHaveBeenCalledWith("user", {
      monthYear: "2026-09", startingBalance: 0, endingBalance: null, currency: "CAD",
    });

    const negative = harness({ body: { monthYear: "2026-10", startingBalance: -125.5, endingBalance: -40 } });
    await upsertMonthlyBalance(negative.req, negative.res, negative.next);
    expect(negative.monthlySummaryService.upsertBalance).toHaveBeenCalledWith("user", {
      monthYear: "2026-10", startingBalance: -125.5, endingBalance: -40, currency: "CAD",
    });
  });

  it.each([
    [listTransactions, { query: { month: "09-2026" } }],
    [createTransaction, { body: { date: "", description: "", amount: -1 } }],
    [importTransactions, { body: { rows: [] } }],
    [listCategories, { query: { includeArchived: "yes" } }],
    [getSummary, { query: {} }],
    [getYearlySummary, { query: { year: "1999" } }],
    [getDateRangeSummary, { query: { from: "2026-10-01", to: "2026-09-01" } }],
    [getDateRangeSummary, { query: { from: "2020-01-01", to: "2025-01-02" } }],
    [upsertMonthlyPlan, { body: { monthYear: "bad", categoryName: "", type: "expense", plannedAmount: -1 } }],
    [upsertMonthlyBalance, { body: { monthYear: "2026-09", startingBalance: "-1" } }],
  ])("forwards validation failures from %s", async (handler, request) => {
    const h = harness(request as Partial<Request>);
    await handler(h.req, h.res, h.next);
    expect(h.next).toHaveBeenCalledWith(expect.any(ZodError));
  });

  it("forwards service errors", async () => {
    const h = harness();
    const error = new Error("boom");
    h.transactionService.list.mockRejectedValue(error);
    await listTransactions(h.req, h.res, h.next);
    expect(h.next).toHaveBeenCalledWith(error);
  });

  it.each([
    [updateTransaction, "transactionService", "update", { body: {}, params: { id: "transaction" } }],
    [deleteTransaction, "transactionService", "delete", { params: { id: "transaction" } }],
    [createCategory, "categoryService", "create", { body: { name: "Home" } }],
    [updateCategory, "categoryService", "update", { body: {}, params: { id: "category" } }],
    [deleteCategory, "categoryService", "delete", { params: { id: "category" } }],
    [listMonthlyPlans, "monthlySummaryService", "listPlans", { query: { month: "2026-09" } }],
    [deleteMonthlyPlan, "monthlySummaryService", "deletePlan", { params: { id: "plan" } }],
    [getMonthlyBalance, "monthlySummaryService", "getBalance", { query: { month: "2026-09" } }],
  ] as const)("forwards dependency failure from %s", async (handler, serviceName, method, request) => {
    const h = harness(request as Partial<Request>);
    const error = new Error("dependency failed");
    (h[serviceName] as unknown as Record<string, ReturnType<typeof vi.fn>>)[method].mockRejectedValue(error);
    await handler(h.req, h.res, h.next);
    expect(h.next).toHaveBeenCalledWith(error);
  });
});
