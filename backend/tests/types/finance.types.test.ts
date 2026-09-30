import { describe, expect, it } from "vitest";
import { expenseAmount, money, monthBounds, monthFromDate } from "../../src/types/finance.types";

describe("finance type helpers", () => {
  it.each([
    ["expense", 42, 42],
    ["expense_refund", 42, -42],
    ["income", 42, 0],
  ] as const)("calculates %s contribution", (type, amount, expected) => {
    expect(expenseAmount({ type, amount })).toBe(expected);
  });

  it.each([
    ["12.34", 12.34],
    [10, 10],
    [null, 0],
    ["invalid", 0],
    [Number.NaN, 0],
  ])("normalizes money %s", (value, expected) => {
    expect(money(value as string | number | null)).toBe(expected);
  });

  it("builds month bounds for normal, leap, and year-end months", () => {
    expect(monthBounds("2026-09")).toEqual({ from: "2026-09-01", to: "2026-09-30" });
    expect(monthBounds("2024-02")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
    expect(monthBounds("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("derives a month from an ISO date", () => {
    expect(monthFromDate("2026-09-30")).toBe("2026-09");
  });
});
