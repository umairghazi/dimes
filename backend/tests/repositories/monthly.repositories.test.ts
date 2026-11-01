import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MonthlyBalanceRepository } from "../../src/repositories/monthlyBalance.repository";
import { MonthlyPlanRepository } from "../../src/repositories/monthlyPlan.repository";
import { calls, createSupabaseMock } from "../helpers/supabaseMock";

const balanceRow = { id: "balance", user_id: "user", month_year: "2026-09", starting_balance: "100.50", ending_balance: null, currency: "CAD" };
const planRow = { id: "plan", user_id: "user", month_year: "2026-09", category_id: "food", category_name: "Food", type: "expense", planned_amount: "250.25", currency: "CAD", carry_forward: false };

describe("MonthlyBalanceRepository", () => {
  beforeEach(() => vi.useRealTimers());

  it("gets a mapped balance or null", async () => {
    const mock = createSupabaseMock([{ data: balanceRow }, { data: null }]);
    const repo = new MonthlyBalanceRepository(mock.db as unknown as SupabaseClient);
    await expect(repo.getByMonth("user", "2026-09")).resolves.toEqual({ id: "balance", userId: "user", monthYear: "2026-09", startingBalance: 100.5, endingBalance: null, currency: "CAD" });
    await expect(repo.getByMonth("user", "2026-10")).resolves.toBeNull();
  });

  it("lists a bounded year and maps ending balances", async () => {
    const mock = createSupabaseMock([{ data: [{ ...balanceRow, ending_balance: "90.25" }] }]);
    const rows = await new MonthlyBalanceRepository(mock.db as unknown as SupabaseClient).listByYear("user", 2026);
    expect(rows[0].endingBalance).toBe(90.25);
    expect(calls(mock.builders[0], "gte")).toContainEqual(["month_year", "2026-01"]);
    expect(calls(mock.builders[0], "lte")).toContainEqual(["month_year", "2026-12"]);
  });

  it("upserts with defaults", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-20T12:00:00Z"));
    const mock = createSupabaseMock([{ data: balanceRow }]);
    await new MonthlyBalanceRepository(mock.db as unknown as SupabaseClient).upsert("user", { monthYear: "2026-09", startingBalance: 100.5 });
    expect(calls(mock.builders[0], "upsert")[0]).toEqual([{
      user_id: "user", month_year: "2026-09", starting_balance: 100.5, ending_balance: null,
      currency: "CAD", updated_at: "2026-09-20T12:00:00.000Z",
    }, { onConflict: "user_id,month_year" }]);
  });
});

describe("MonthlyPlanRepository", () => {
  beforeEach(() => vi.useRealTimers());

  it("lists and maps monthly plans", async () => {
    const mock = createSupabaseMock([{ data: [planRow] }]);
    const rows = await new MonthlyPlanRepository(mock.db as unknown as SupabaseClient).listByMonth("user", "2026-09");
    expect(rows[0]).toEqual({ id: "plan", userId: "user", monthYear: "2026-09", categoryId: "food", categoryName: "Food", type: "expense", plannedAmount: 250.25, currency: "CAD", carryForward: false, isInherited: false, sourceMonthYear: "2026-09" });
    expect(calls(mock.builders[0], "lte")).toContainEqual(["month_year", "2026-09"]);
  });

  it("inherits recurring plans and lets the latest explicit plan stop recurrence", async () => {
    const recurring = { ...planRow, id: "aug", month_year: "2026-08", carry_forward: true };
    const stopped = { ...planRow, id: "sep", month_year: "2026-09", carry_forward: false };
    const inheritedMock = createSupabaseMock([{ data: [recurring] }]);
    const inherited = await new MonthlyPlanRepository(inheritedMock.db as unknown as SupabaseClient).listByMonth("user", "2026-09");
    expect(inherited[0]).toMatchObject({ id: "aug", monthYear: "2026-08", isInherited: true, sourceMonthYear: "2026-08" });

    const stoppedMock = createSupabaseMock([{ data: [stopped, recurring] }]);
    const rows = await new MonthlyPlanRepository(stoppedMock.db as unknown as SupabaseClient).listByMonth("user", "2026-10");
    expect(rows).toEqual([]);
  });

  it("upserts explicit and default fields", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-20T12:00:00Z"));
    const mock = createSupabaseMock([{ data: planRow }]);
    await new MonthlyPlanRepository(mock.db as unknown as SupabaseClient).upsert("user", {
      monthYear: "2026-09", categoryName: "Food", type: "expense", plannedAmount: 250.25,
    });
    expect(calls(mock.builders[0], "upsert")[0]).toEqual([{
      user_id: "user", month_year: "2026-09", category_id: null, category_name: "Food", type: "expense",
      planned_amount: 250.25, currency: "CAD", carry_forward: false, updated_at: "2026-09-20T12:00:00.000Z",
    }, { onConflict: "user_id,month_year,category_name,type" }]);
  });

  it("deletes only the user's plan", async () => {
    const mock = createSupabaseMock([{ data: null }]);
    await new MonthlyPlanRepository(mock.db as unknown as SupabaseClient).delete("user", "plan");
    expect(calls(mock.builders[0], "eq")).toEqual([["user_id", "user"], ["id", "plan"]]);
  });
});
