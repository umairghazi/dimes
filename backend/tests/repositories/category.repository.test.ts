import { beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CategoryRepository } from "../../src/repositories/category.repository";
import { calls, createSupabaseMock } from "../helpers/supabaseMock";

const root = { id: "home", user_id: "user", parent_id: null, name: "Home", type: "expense", is_fixed: true, sort_order: 1, deleted_at: null };
const child = { id: "mortgage", user_id: "user", parent_id: "home", name: "Mortgage", type: "expense", is_fixed: false, sort_order: 2, deleted_at: null };

describe("CategoryRepository", () => {
  beforeEach(() => { vi.useRealTimers(); });

  it("maps a category tree with paths, depth, children, and archive state", async () => {
    const archived = { ...child, id: "old", name: "Old", deleted_at: "2026-01-01" };
    const mock = createSupabaseMock([{ data: [root, child, archived] }]);
    const repo = new CategoryRepository(mock.db as unknown as SupabaseClient);
    const rows = await repo.listByUser("user", "expense", true);
    expect(rows).toEqual([
      expect.objectContaining({ id: "home", parentName: null, depth: 0, hasChildren: true, isArchived: false, path: [{ id: "home", name: "Home" }] }),
      expect.objectContaining({ id: "mortgage", parentName: "Home", depth: 1, hasChildren: false, path: [{ id: "home", name: "Home" }, { id: "mortgage", name: "Mortgage" }] }),
      expect.objectContaining({ id: "old", isArchived: true }),
    ]);
    expect(calls(mock.builders[0], "is")).toEqual([]);
    expect(calls(mock.builders[0], "eq")).toContainEqual(["type", "expense"]);
  });

  it("filters archived categories by default and handles cyclic stored paths", async () => {
    const a = { ...root, id: "a", parent_id: "b", name: "A" };
    const b = { ...root, id: "b", parent_id: "a", name: "B" };
    const mock = createSupabaseMock([{ data: [a, b] }]);
    const rows = await new CategoryRepository(mock.db as unknown as SupabaseClient).listByUser("user");
    expect(calls(mock.builders[0], "is")).toContainEqual(["deleted_at", null]);
    expect(rows[0].path).toHaveLength(2);
  });

  it("finds active categories and reports absence", async () => {
    const mock = createSupabaseMock([{ data: [root] }, { data: [] }]);
    const repo = new CategoryRepository(mock.db as unknown as SupabaseClient);
    await expect(repo.findById("user", "home")).resolves.toMatchObject({ id: "home" });
    await expect(repo.findById("user", "missing")).resolves.toBeNull();
  });

  it("checks category ownership and active state", async () => {
    const mock = createSupabaseMock([{ data: root }, { data: null }]);
    const repo = new CategoryRepository(mock.db as unknown as SupabaseClient);
    await expect(repo.existsForUser("user", "home")).resolves.toBe(true);
    await expect(repo.existsForUser("user", "missing")).resolves.toBe(false);
  });

  it("creates with defaults and returns the refreshed tree item", async () => {
    const mock = createSupabaseMock([{ data: child }, { data: [root, child] }]);
    const repo = new CategoryRepository(mock.db as unknown as SupabaseClient);
    const result = await repo.create("user", { name: "Mortgage", parentId: "home" });
    expect(result).toMatchObject({ id: "mortgage", parentName: "Home" });
    expect(calls(mock.builders[0], "insert")[0][0]).toEqual(expect.objectContaining({ user_id: "user", name: "Mortgage", parent_id: "home", type: "expense", is_fixed: false, sort_order: 0 }));
  });

  it("falls back to mapping the write result when refresh omits it", async () => {
    const mock = createSupabaseMock([{ data: root }, { data: [] }]);
    const result = await new CategoryRepository(mock.db as unknown as SupabaseClient).create("user", { name: "Home" });
    expect(result).toMatchObject({ id: "home", path: [{ id: "home", name: "Home" }] });
  });

  it("updates only supplied fields", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-20T12:00:00Z"));
    const updated = { ...root, name: "Housing", parent_id: null, type: "income", is_fixed: false, sort_order: 9 };
    const mock = createSupabaseMock([{ data: updated }, { data: [updated] }]);
    const repo = new CategoryRepository(mock.db as unknown as SupabaseClient);
    await repo.update("user", "home", { name: "Housing", parentId: null, type: "income", isFixed: false, sortOrder: 9 });
    expect(calls(mock.builders[0], "update")[0][0]).toEqual({
      updated_at: "2026-09-20T12:00:00.000Z", name: "Housing", parent_id: null, type: "income", is_fixed: false, sort_order: 9,
    });
  });

  it("soft deletes categories and clears child parents", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-20T12:00:00Z"));
    const mock = createSupabaseMock([{ data: null }, { data: null }]);
    const repo = new CategoryRepository(mock.db as unknown as SupabaseClient);
    await repo.delete("user", "home");
    await repo.clearParent("user", "home");
    expect(calls(mock.builders[0], "update")[0][0]).toEqual({ deleted_at: "2026-09-20T12:00:00.000Z", updated_at: "2026-09-20T12:00:00.000Z" });
    expect(calls(mock.builders[1], "update")[0][0]).toEqual({ parent_id: null, updated_at: "2026-09-20T12:00:00.000Z" });
  });
});
