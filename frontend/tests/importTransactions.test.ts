import { findDuplicateImportLines, parseImportRows } from "@/features/import/importTransactions";

describe("transaction import parsing", () => {
  it("parses sheet headers and preserves slash category names", () => {
    const rows = parseImportRows(
      "Date\tDescription\tAmount\tCategory\n01 Sep 26\tRoyal Oak Dental\t$63.20\tHealth / Medical / Supplements",
      "expense",
      "2026-09",
    );

    expect(rows).toEqual([expect.objectContaining({
      sourceLine: 2,
      date: "2026-09-01",
      monthYear: "2026-09",
      description: "Royal Oak Dental",
      amount: 63.2,
      type: "expense",
      categoryName: "Health / Medical / Supplements",
      parentName: null,
      currency: "CAD",
    })]);
  });

  it("supports expense and income column order without headers", () => {
    expect(parseImportRows("2026-09-02\tCostco\t45.96\tGroceries", "expense", "2026-09")[0])
      .toEqual(expect.objectContaining({ description: "Costco", amount: 45.96, type: "expense" }));
    expect(parseImportRows("2026-09-15\t4869.43\tSalary\tPaycheck", "income", "2026-09")[0])
      .toEqual(expect.objectContaining({ description: "Salary", amount: 4869.43, type: "income" }));
  });

  it("turns negative expenses and explicit refunds into positive refund amounts", () => {
    const input = "Date\tDescription\tAmount\tCategory\tType\n12 Sep 26\tAdidas\t($192.10)\tClothes / Style\tExpense\n16 Sep 26\tReturn\t107.58\tClothes / Style\tRefund";
    const rows = parseImportRows(input, "expense", "2026-09");
    expect(rows.map(({ amount, type }) => ({ amount, type }))).toEqual([
      { amount: 192.1, type: "expense_refund" },
      { amount: 107.58, type: "expense_refund" },
    ]);
  });

  it("rejects invalid rows and negative income", () => {
    const input = "Date\tDescription\tAmount\nnot-a-date\tBad date\t10\n01 Sep 26\tZero\t0\n01 Sep 26\tNegative income\t-5\n01 Sep 26\t\t10";
    expect(parseImportRows(input, "income", "2026-09")).toEqual([]);
    expect(parseImportRows("", "expense", "2026-09")).toEqual([]);
  });

  it("accepts ordinal dates and tracks original line numbers", () => {
    const [row] = parseImportRows("Date\tDescription\tActual\nSeptember 3rd 2026\tPresto\t$100", "expense", "2026-09");
    expect(row).toEqual(expect.objectContaining({ date: "2026-09-03", sourceLine: 2 }));
  });

  it("marks every line participating in an in-file duplicate", () => {
    const rows = parseImportRows(
      "01 Sep 26\tCostco\t45.96\tGroceries\n01 Sep 26\t  COSTCO  \t45.960\tOther\n02 Sep 26\tCostco\t45.96\tGroceries",
      "expense",
      "2026-09",
    );
    expect([...findDuplicateImportLines(rows)]).toEqual([1, 2]);
  });
});
