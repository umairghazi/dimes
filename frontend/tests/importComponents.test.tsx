import { createTheme, ThemeProvider } from "@mui/material";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ImportPastePanel } from "@/features/import/ImportPastePanel";
import { ImportPreviewTable } from "@/features/import/ImportPreviewTable";
import { ParsedImportRow } from "@/features/import/importTransactions";

function renderWithTheme(node: React.ReactNode) {
  return render(<ThemeProvider theme={createTheme()}>{node}</ThemeProvider>);
}

describe("import UI", () => {
  it("wires paste, type, sample, navigation, and import actions", async () => {
    const user = userEvent.setup();
    const handlers = {
      onPreviousMonth: vi.fn(), onNextMonth: vi.fn(), onTextChange: vi.fn(), onTypeChange: vi.fn(),
      onUseSample: vi.fn(), onImport: vi.fn(),
    };
    renderWithTheme(<ImportPastePanel month="2026-09" type="expense" text="Costco" rowCount={1} isCurrentMonth={false} isImporting={false} {...handlers} />);

    await user.type(screen.getByRole("textbox"), "!");
    expect(handlers.onTextChange).toHaveBeenLastCalledWith("Costco!");
    await user.click(screen.getByRole("button", { name: "Use sample" }));
    await user.click(screen.getByRole("button", { name: "Import rows" }));
    expect(handlers.onUseSample).toHaveBeenCalledOnce();
    expect(handlers.onImport).toHaveBeenCalledOnce();

    const navigationButtons = screen.getAllByRole("button").slice(0, 2);
    await user.click(navigationButtons[0]);
    await user.click(navigationButtons[1]);
    expect(handlers.onPreviousMonth).toHaveBeenCalledOnce();
    expect(handlers.onNextMonth).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Income default" }));
    expect(handlers.onTypeChange).toHaveBeenCalledWith("income");
  });

  it("disables import while there are no valid rows or a request is active", () => {
    const base = {
      month: "2026-09", type: "expense" as const, text: "", isCurrentMonth: true,
      onPreviousMonth: vi.fn(), onNextMonth: vi.fn(), onTextChange: vi.fn(), onTypeChange: vi.fn(),
      onUseSample: vi.fn(), onImport: vi.fn(),
    };
    const { rerender } = renderWithTheme(<ImportPastePanel {...base} rowCount={0} isImporting={false} />);
    expect(screen.getByRole("button", { name: "Import rows" })).toBeDisabled();
    expect(screen.getAllByRole("button")[1]).toBeDisabled();
    rerender(<ThemeProvider theme={createTheme()}><ImportPastePanel {...base} rowCount={2} isImporting /></ThemeProvider>);
    expect(screen.getByRole("button", { name: "Importing..." })).toBeDisabled();
  });

  it("renders empty, regular, refund, uncategorized, and duplicate preview states", () => {
    const { rerender } = renderWithTheme(<ImportPreviewTable rows={[]} duplicateLines={new Set()} fallbackMonth="2026-09" />);
    expect(screen.getByText("Paste transactions to preview import rows.")).toBeVisible();

    const rows: ParsedImportRow[] = [
      { sourceLine: 2, date: "2026-09-12", monthYear: "2026-09", description: "Adidas", amount: 192.1, type: "expense_refund", categoryName: "Clothes / Style", parentName: null, currency: "CAD" },
      { sourceLine: 3, date: "2026-09-15", description: "Salary", amount: 4869.43, type: "income", categoryName: null, parentName: null, currency: "CAD" },
    ];
    rerender(<ThemeProvider theme={createTheme()}><ImportPreviewTable rows={rows} duplicateLines={new Set([2])} fallbackMonth="2026-09" /></ThemeProvider>);
    const adidasRow = screen.getByText("Adidas").closest("tr");
    expect(adidasRow).not.toBeNull();
    expect(within(adidasRow!).getByText("Duplicate")).toBeVisible();
    expect(within(adidasRow!).getByText("Expense refund")).toBeVisible();
    expect(within(adidasRow!).getByText("$192.10")).toBeVisible();
    expect(screen.getByText("Uncategorized")).toBeVisible();
    expect(screen.getByText("2 rows")).toBeVisible();
  });
});
