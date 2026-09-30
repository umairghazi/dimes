import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { createFinanceContext } from "../../src/middleware/financeContext.middleware";
import { TransactionService } from "../../src/services/transaction.service";
import { CategoryService } from "../../src/services/category.service";
import { MonthlySummaryService } from "../../src/services/monthlySummary.service";

describe("createFinanceContext", () => {
  it("rejects requests without identity or scoped database client", () => {
    for (const req of [{}, { user: { id: "user", email: "x" } }, { supabase: {} }]) {
      const next = vi.fn();
      createFinanceContext(req as Request, {} as Response, next as NextFunction);
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401, code: "UNAUTHORIZED" }));
    }
  });

  it("assembles request-scoped services", () => {
    const req = { user: { id: "user", email: "x" }, supabase: { from: vi.fn() } } as unknown as Request;
    const next = vi.fn();
    createFinanceContext(req, {} as Response, next as NextFunction);
    expect(req.finance.user).toEqual(req.user);
    expect(req.finance.transactionService).toBeInstanceOf(TransactionService);
    expect(req.finance.categoryService).toBeInstanceOf(CategoryService);
    expect(req.finance.monthlySummaryService).toBeInstanceOf(MonthlySummaryService);
    expect(next).toHaveBeenCalledWith();
  });
});
