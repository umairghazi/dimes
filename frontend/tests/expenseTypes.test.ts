import { expenseAmount } from "@/types/expense.types";

describe("expenseAmount", () => {
  it("returns positive spending, negative refunds, and zero for income", () => {
    expect(expenseAmount({ type: "expense", amount: 10 })).toBe(10);
    expect(expenseAmount({ type: "expense_refund", amount: 10 })).toBe(-10);
    expect(expenseAmount({ type: "income", amount: 10 })).toBe(0);
  });
});
