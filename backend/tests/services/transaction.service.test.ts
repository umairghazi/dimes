import { beforeEach, describe, expect, it, vi } from "vitest";
import { TransactionService } from "../../src/services/transaction.service";
import type { TransactionRepository } from "../../src/repositories/transaction.repository";
import type { CategoryRepository } from "../../src/repositories/category.repository";
import { category, transaction } from "../helpers/fixtures";

describe("TransactionService", () => {
  const transactionRepo = {
    listByUser: vi.fn(), listByMonths: vi.fn(), findById: vi.fn(),
    create: vi.fn(), update: vi.fn(), delete: vi.fn(),
  };
  const categoryRepo = { listByUser: vi.fn(), findById: vi.fn(), create: vi.fn() };
  let service: TransactionService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new TransactionService(
      transactionRepo as unknown as TransactionRepository,
      categoryRepo as unknown as CategoryRepository,
    );
  });

  it("lists transactions with filters", async () => {
    transactionRepo.listByUser.mockResolvedValue([]);
    await service.list("user", { month: "2026-09", type: "income" });
    expect(transactionRepo.listByUser).toHaveBeenCalledWith("user", { month: "2026-09", type: "income" });
  });

  it("creates uncategorized transactions", async () => {
    const created = transaction();
    transactionRepo.create.mockResolvedValue(created);
    await expect(service.create("user", { date: "2026-09-01", description: "Food", amount: 10 }))
      .resolves.toBe(created);
    expect(categoryRepo.findById).not.toHaveBeenCalled();
  });

  it("creates a transaction with a matching category", async () => {
    categoryRepo.findById.mockResolvedValue(category({ id: "food" }));
    transactionRepo.create.mockResolvedValue(transaction({ categoryId: "food" }));
    await service.create("user", { date: "2026-09-01", description: "Food", amount: 10, categoryId: "food" });
    expect(transactionRepo.create).toHaveBeenCalledWith("user", expect.objectContaining({ categoryId: "food" }));
  });

  it("rejects missing and mismatched categories", async () => {
    categoryRepo.findById.mockResolvedValueOnce(null).mockResolvedValueOnce(category({ type: "income" }));
    await expect(service.create("user", { date: "2026-09-01", description: "Food", amount: 10, categoryId: "missing" }))
      .rejects.toMatchObject({ code: "CATEGORY_NOT_FOUND" });
    await expect(service.create("user", { date: "2026-09-01", description: "Food", amount: 10, categoryId: "salary" }))
      .rejects.toMatchObject({ code: "CATEGORY_TYPE_MISMATCH" });
  });

  it("allows refunds to use expense categories", async () => {
    categoryRepo.findById.mockResolvedValue(category({ id: "clothes", type: "expense" }));
    transactionRepo.create.mockResolvedValue(transaction({ type: "expense_refund" }));
    await expect(service.create("user", {
      date: "2026-09-01", description: "Refund", amount: 10, categoryId: "clothes", type: "expense_refund",
    })).resolves.toMatchObject({ type: "expense_refund" });
  });

  it("updates using existing values when omitted", async () => {
    const existing = transaction({ categoryId: "salary", type: "income" });
    transactionRepo.findById.mockResolvedValue(existing);
    categoryRepo.findById.mockResolvedValue(category({ id: "salary", type: "income" }));
    transactionRepo.update.mockResolvedValue({ ...existing, description: "Pay" });
    await service.update("user", existing.id, { description: "Pay" });
    expect(categoryRepo.findById).toHaveBeenCalledWith("user", "salary");
    expect(transactionRepo.update).toHaveBeenCalledWith("user", existing.id, { description: "Pay" });
  });

  it("validates an explicitly changed category and type", async () => {
    const existing = transaction({ categoryId: null, type: "expense" });
    transactionRepo.findById.mockResolvedValue(existing);
    categoryRepo.findById.mockResolvedValue(category({ id: "salary", type: "income" }));
    transactionRepo.update.mockResolvedValue({ ...existing, categoryId: "salary", type: "income" });
    await service.update("user", existing.id, { categoryId: "salary", type: "income" });
    expect(categoryRepo.findById).toHaveBeenCalledWith("user", "salary");
  });

  it("rejects updating an unknown transaction", async () => {
    transactionRepo.findById.mockResolvedValue(null);
    await expect(service.update("user", "missing", {})).rejects.toMatchObject({ code: "TRANSACTION_NOT_FOUND" });
  });

  it("deletes transactions", async () => {
    transactionRepo.delete.mockResolvedValue(undefined);
    await service.delete("user", "transaction");
    expect(transactionRepo.delete).toHaveBeenCalledWith("user", "transaction");
  });

  it("imports nested categories, compacts repeated path segments, and applies defaults", async () => {
    transactionRepo.listByMonths.mockResolvedValue([]);
    categoryRepo.listByUser.mockResolvedValue([]);
    categoryRepo.create
      .mockImplementation(async (_user: string, data: { name: string; parentId: string | null }) => category({ id: data.name.toLowerCase(), name: data.name, parentId: data.parentId }));
    transactionRepo.create.mockImplementation(async (_user: string, data: object) => transaction(data));

    const result = await service.importRows("user", [{
      date: "2026-09-01", description: "Mortgage", amount: 1000, type: "expense",
      categoryName: "Home - Home - Mortgage",
    }]);

    expect(categoryRepo.create).toHaveBeenCalledTimes(2);
    expect(categoryRepo.create).toHaveBeenNthCalledWith(1, "user", expect.objectContaining({ name: "Home", parentId: null }));
    expect(categoryRepo.create).toHaveBeenNthCalledWith(2, "user", expect.objectContaining({ name: "Mortgage", parentId: "home" }));
    expect(result).toMatchObject({ createdParents: 1, createdCategories: 1, skippedDuplicates: 0, processedRows: 1 });
    expect(transactionRepo.create).toHaveBeenCalledWith("user", expect.objectContaining({ currency: "CAD", source: "import", tags: ["sheets-import"] }));
  });

  it("treats slash as text rather than a hierarchy delimiter", async () => {
    transactionRepo.listByMonths.mockResolvedValue([]);
    categoryRepo.listByUser.mockResolvedValue([]);
    categoryRepo.create.mockResolvedValue(category({ id: "health", name: "Health / Medical" }));
    transactionRepo.create.mockResolvedValue(transaction());
    await service.importRows("user", [{ date: "2026-09-01", description: "Doctor", amount: 20, type: "expense", categoryName: "Health / Medical" }]);
    expect(categoryRepo.create).toHaveBeenCalledTimes(1);
    expect(categoryRepo.create).toHaveBeenCalledWith("user", expect.objectContaining({ name: "Health / Medical" }));
  });

  it("reuses existing category paths case-insensitively and maps refunds to expense categories", async () => {
    transactionRepo.listByMonths.mockResolvedValue([]);
    categoryRepo.listByUser.mockResolvedValue([
      category({ id: "home", name: "Home", parentId: null }),
      category({ id: "insurance", name: "Insurance", parentId: "home" }),
    ]);
    transactionRepo.create.mockImplementation(async (_user: string, data: object) => transaction(data));
    await service.importRows("user", [{
      date: "2026-09-01", description: "Refund", amount: 20, type: "expense_refund", categoryName: " home - INSURANCE ",
    }]);
    expect(categoryRepo.create).not.toHaveBeenCalled();
    expect(transactionRepo.create).toHaveBeenCalledWith("user", expect.objectContaining({ categoryId: "insurance", type: "expense_refund" }));
  });

  it("skips duplicates already stored and repeated within the same batch", async () => {
    const existing = transaction({ date: "2026-09-01", monthYear: "2026-09", description: "Coffee", amount: 5, type: "expense" });
    transactionRepo.listByMonths.mockResolvedValue([existing]);
    categoryRepo.listByUser.mockResolvedValue([]);
    transactionRepo.create.mockImplementation(async (_user: string, data: object) => transaction(data));
    const rows = [
      { date: "2026-09-01", description: "Coffee", amount: 5, type: "expense" as const },
      { date: "2026-09-02", description: "Tea", amount: 4, type: "expense" as const },
      { date: "2026-09-02", description: "  tea ", amount: 4, type: "expense" as const },
    ];
    const result = await service.importRows("user", rows);
    expect(result.skippedDuplicates).toBe(2);
    expect(result.transactions).toHaveLength(1);
    expect(transactionRepo.listByMonths).toHaveBeenCalledWith("user", ["2026-09"]);
  });
});
