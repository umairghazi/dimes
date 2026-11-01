import { FinanceCategory, MonthlyPlan } from "@/api/finance.api";
import { buildRows, budgetTreeRows } from "@/components/finance/budgetRows";
import { categoryLabel } from "@/components/finance/categoryLabels";
import { Expense } from "@/types/expense.types";

function category(overrides: Partial<FinanceCategory> & Pick<FinanceCategory, "id" | "name">): FinanceCategory {
  return {
    userId: "user-1", parentId: null, parentName: null, type: "expense", isFixed: false,
    sortOrder: 0, isArchived: false, depth: 0, path: [], hasChildren: false, ...overrides,
  };
}

function transaction(overrides: Partial<Expense> & Pick<Expense, "id" | "amount" | "type">): Expense {
  return {
    userId: "user-1", date: "2026-09-01", monthYear: "2026-09", description: "Txn",
    currency: "CAD", category: "Uncategorized", source: "manual", isRecurring: false, tags: [],
    createdAt: "2026-09-01", updatedAt: "2026-09-01", ...overrides,
  };
}

describe("category labels and budget rows", () => {
  const categories = [
    category({ id: "home", name: "Home", hasChildren: true, path: [{ id: "home", name: "Home" }] }),
    category({ id: "mortgage", name: "Mortgage", parentId: "home", parentName: "Home", depth: 1,
      path: [{ id: "home", name: "Home" }, { id: "mortgage", name: "Mortgage" }] }),
    category({ id: "groceries", name: "Groceries", path: [{ id: "groceries", name: "Groceries" }] }),
    category({ id: "salary", name: "Paycheck", type: "income", path: [{ id: "salary", name: "Paycheck" }] }),
  ];

  it("uses arrow-separated paths and falls back to a category name", () => {
    expect(categoryLabel(categories[1])).toBe("Home -> Mortgage");
    expect(categoryLabel(category({ id: "blank", name: "Other", path: [{ id: "blank", name: " " }] }))).toBe("Other");
  });

  it("combines spending, refunds, plans, and unused leaves", () => {
    const transactions = [
      transaction({ id: "e1", amount: 1000, type: "expense", categoryId: "mortgage", category: "Mortgage" }),
      transaction({ id: "r1", amount: 200, type: "expense_refund", categoryId: "mortgage", category: "Mortgage" }),
      transaction({ id: "i1", amount: 5000, type: "income", categoryId: "salary", category: "Paycheck" }),
    ];
    const plans: MonthlyPlan[] = [{ id: "p1", userId: "user-1", monthYear: "2026-09", categoryId: "mortgage", categoryName: "Mortgage", type: "expense", plannedAmount: 1200, currency: "CAD", carryForward: true, isInherited: true, sourceMonthYear: "2026-08" }];
    const rows = buildRows(transactions, plans, "expense", categories);
    const mortgage = rows.find((row) => row.categoryId === "mortgage");
    expect(mortgage).toEqual(expect.objectContaining({ planned: 1200, spent: 1000, refunded: 200, actual: 800, diff: 400 }));
    expect(mortgage).toEqual(expect.objectContaining({ carryForward: true, isInherited: true, sourceMonthYear: "2026-08" }));
    expect(rows.find((row) => row.categoryId === "groceries")).toEqual(expect.objectContaining({ actual: 0 }));
    expect(rows.some((row) => row.categoryId === "home")).toBe(false);
  });

  it("resolves unambiguous legacy plans and keeps ambiguous ones unlinked", () => {
    const duplicate = category({ id: "other-groceries", name: "Groceries", parentId: "home", depth: 1,
      path: [{ id: "home", name: "Home" }, { id: "other-groceries", name: "Groceries" }] });
    const plans: MonthlyPlan[] = [
      { id: "p1", userId: "u", monthYear: "2026-09", categoryId: null, categoryName: "Home -> Mortgage", type: "expense", plannedAmount: 10, currency: "CAD", carryForward: false, isInherited: false, sourceMonthYear: "2026-09" },
      { id: "p2", userId: "u", monthYear: "2026-09", categoryId: null, categoryName: "Groceries", type: "expense", plannedAmount: 20, currency: "CAD", carryForward: false, isInherited: false, sourceMonthYear: "2026-09" },
    ];
    const rows = buildRows([], plans, "expense", [...categories, duplicate]);
    expect(rows.find((row) => row.categoryId === "mortgage")?.planned).toBe(10);
    expect(rows.find((row) => row.key === "unlinked:Groceries")?.planned).toBe(20);
  });

  it("rolls leaf totals into ancestors and orders siblings by actual amount", () => {
    const rows = buildRows([
      transaction({ id: "m", amount: 1000, type: "expense", categoryId: "mortgage", category: "Mortgage" }),
      transaction({ id: "g", amount: 200, type: "expense", categoryId: "groceries", category: "Groceries" }),
    ], [], "expense", categories);
    const tree = budgetTreeRows(rows);
    expect(tree.map(({ label, depth, actual }) => ({ label, depth, actual }))).toEqual([
      { label: "Home", depth: 0, actual: 1000 },
      { label: "Mortgage", depth: 1, actual: 1000 },
      { label: "Groceries", depth: 0, actual: 200 },
    ]);
  });
});
