import type { FinanceCategory, FinanceTransaction } from "../../src/types/finance.types";

export function category(overrides: Partial<FinanceCategory> = {}): FinanceCategory {
  const id = overrides.id ?? "category-id";
  const name = overrides.name ?? "Category";
  return {
    id,
    userId: "user-id",
    parentId: null,
    parentName: null,
    name,
    type: "expense",
    isFixed: false,
    sortOrder: 0,
    isArchived: false,
    depth: 0,
    path: [{ id, name }],
    hasChildren: false,
    ...overrides,
  };
}

export function transaction(overrides: Partial<FinanceTransaction> = {}): FinanceTransaction {
  return {
    id: "transaction-id",
    userId: "user-id",
    date: "2026-09-10",
    monthYear: "2026-09",
    description: "Transaction",
    amount: 100,
    currency: "CAD",
    categoryId: null,
    category: "Uncategorized",
    categoryPath: [],
    type: "expense",
    merchantName: null,
    source: "manual",
    isRecurring: false,
    tags: [],
    originalDescription: null,
    createdAt: "2026-09-10T00:00:00Z",
    updatedAt: "2026-09-10T00:00:00Z",
    ...overrides,
  };
}
