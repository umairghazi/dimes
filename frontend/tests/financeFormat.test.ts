import { currency, currencyWithCents, elapsedDaysInMonth, formatMonthLabel, signedCurrency } from "@/components/finance/financeFormat";

describe("finance formatting", () => {
  it("formats month and currency values", () => {
    expect(formatMonthLabel("2026-09")).toBe("September 2026");
    expect(currency(1234.49)).toBe("$1,234");
    expect(currencyWithCents(1234.5)).toBe("$1,234.50");
  });

  it("adds a sign only when the value is non-zero", () => {
    expect(signedCurrency(42)).toBe("+$42");
    expect(signedCurrency(-42)).toBe("-$42");
    expect(signedCurrency(0)).toBe("$0");
  });

  it("counts elapsed days for past, current, and future months", () => {
    const now = new Date(2026, 8, 15);
    expect(elapsedDaysInMonth("2026-09", now)).toBe(15);
    expect(elapsedDaysInMonth("2026-08", now)).toBe(31);
    expect(elapsedDaysInMonth("2026-10", now)).toBe(0);
    expect(elapsedDaysInMonth("2025-02", now)).toBe(28);
  });
});
