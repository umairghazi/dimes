import { apiClient } from "@/api/client";
import { financeApi } from "@/api/finance.api";

vi.mock("@/api/client", () => ({
  apiClient: {
    get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn(),
  },
}));

describe("financeApi", () => {
  beforeEach(() => vi.clearAllMocks());

  it("maps transaction endpoints and unwraps response data", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { data: [{ id: "t1" }], total: 1 } });
    await expect(financeApi.transactions({ month: "2026-09", type: "expense" })).resolves.toEqual({ data: [{ id: "t1" }], total: 1 });
    expect(apiClient.get).toHaveBeenCalledWith("/finance/transactions", { params: { month: "2026-09", type: "expense" } });

    const input = { date: "2026-09-01", description: "Costco", amount: 10, type: "expense" as const };
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: "t1" } });
    await expect(financeApi.createTransaction(input)).resolves.toEqual({ id: "t1" });
    expect(apiClient.post).toHaveBeenCalledWith("/finance/transactions", input);

    vi.mocked(apiClient.patch).mockResolvedValue({ data: { id: "t1", amount: 20 } });
    await financeApi.updateTransaction("t1", { amount: 20 });
    expect(apiClient.patch).toHaveBeenCalledWith("/finance/transactions/t1", { amount: 20 });
    await financeApi.deleteTransaction("t1");
    expect(apiClient.delete).toHaveBeenCalledWith("/finance/transactions/t1");
  });

  it("maps import and category endpoints", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { ok: true } });
    const rows = [{ date: "2026-09-01", description: "Costco", amount: 10, type: "expense" as const }];
    await financeApi.importTransactions(rows);
    expect(apiClient.post).toHaveBeenCalledWith("/finance/transactions/import", { rows });

    vi.mocked(apiClient.get).mockResolvedValue({ data: [] });
    await financeApi.categories({ type: "expense", includeArchived: true });
    expect(apiClient.get).toHaveBeenCalledWith("/finance/categories", { params: { type: "expense", includeArchived: true } });

    await financeApi.createCategory({ name: "Home" });
    expect(apiClient.post).toHaveBeenCalledWith("/finance/categories", { name: "Home" });
    vi.mocked(apiClient.patch).mockResolvedValue({ data: {} });
    await financeApi.updateCategory("c1", { name: "Housing" });
    expect(apiClient.patch).toHaveBeenCalledWith("/finance/categories/c1", { name: "Housing" });
    await financeApi.deleteCategory("c1");
    expect(apiClient.delete).toHaveBeenCalledWith("/finance/categories/c1");
  });

  it("maps plan, balance, and report endpoints", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] });
    await financeApi.monthlyPlans("2026-09");
    expect(apiClient.get).toHaveBeenCalledWith("/finance/plans", { params: { month: "2026-09" } });

    const plan = { monthYear: "2026-09", categoryName: "Home", type: "expense" as const, plannedAmount: 1000 };
    vi.mocked(apiClient.put).mockResolvedValue({ data: {} });
    await financeApi.upsertMonthlyPlan(plan);
    expect(apiClient.put).toHaveBeenCalledWith("/finance/plans", plan);
    await financeApi.deleteMonthlyPlan("p1");
    expect(apiClient.delete).toHaveBeenCalledWith("/finance/plans/p1");
    vi.mocked(apiClient.post).mockResolvedValue({ data: [] });
    await financeApi.copyPreviousMonthlyPlans("2026-10");
    expect(apiClient.post).toHaveBeenCalledWith("/finance/plans/copy-previous", { month: "2026-10" });

    await financeApi.monthlyBalance("2026-09");
    expect(apiClient.get).toHaveBeenCalledWith("/finance/balance", { params: { month: "2026-09" } });
    const balance = { monthYear: "2026-09", startingBalance: 4196 };
    await financeApi.upsertMonthlyBalance(balance);
    expect(apiClient.put).toHaveBeenCalledWith("/finance/balance", balance);

    await financeApi.summary("2026-09");
    expect(apiClient.get).toHaveBeenCalledWith("/finance/summary", { params: { month: "2026-09" } });
    await financeApi.yearlySummary(2026);
    expect(apiClient.get).toHaveBeenCalledWith("/finance/yearly-summary", { params: { year: 2026 } });
    await financeApi.dateRangeSummary("2026-04-01", "2026-09-29");
    expect(apiClient.get).toHaveBeenCalledWith("/finance/range-summary", { params: { from: "2026-04-01", to: "2026-09-29" } });
  });
});
