import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryService } from "../../src/services/category.service";
import type { CategoryRepository } from "../../src/repositories/category.repository";
import { AppError } from "../../src/errors/AppError";
import { category } from "../helpers/fixtures";

describe("CategoryService", () => {
  const repo = {
    listByUser: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  let service: CategoryService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new CategoryService(repo as unknown as CategoryRepository);
  });

  it("delegates active and archived category listing", async () => {
    repo.listByUser.mockResolvedValue([]);
    await service.list("user", "income", true);
    expect(repo.listByUser).toHaveBeenCalledWith("user", "income", true);
  });

  it("creates a root category without loading the tree", async () => {
    const created = category();
    repo.create.mockResolvedValue(created);
    await expect(service.create("user", { name: "Home" })).resolves.toBe(created);
    expect(repo.listByUser).not.toHaveBeenCalled();
  });

  it("creates a child under a same-type parent", async () => {
    const parent = category({ id: "home", name: "Home" });
    repo.listByUser.mockResolvedValue([parent]);
    repo.create.mockResolvedValue(category({ id: "mortgage", parentId: "home" }));
    await service.create("user", { name: "Mortgage", parentId: "home", type: "expense" });
    expect(repo.create).toHaveBeenCalledWith("user", expect.objectContaining({ parentId: "home" }));
  });

  it("rejects a missing parent", async () => {
    repo.listByUser.mockResolvedValue([]);
    await expect(service.create("user", { name: "Child", parentId: "missing" }))
      .rejects.toMatchObject({ statusCode: 404, code: "CATEGORY_PARENT_NOT_FOUND" });
  });

  it("rejects a parent with a different type", async () => {
    repo.listByUser.mockResolvedValue([category({ id: "salary", type: "income" })]);
    await expect(service.create("user", { name: "Child", parentId: "salary", type: "expense" }))
      .rejects.toMatchObject({ code: "CATEGORY_PARENT_TYPE_MISMATCH" });
  });

  it("rejects an update for an unknown category", async () => {
    repo.findById.mockResolvedValue(null);
    await expect(service.update("user", "missing", { name: "New" }))
      .rejects.toEqual(expect.objectContaining({ statusCode: 404, code: "CATEGORY_NOT_FOUND" }));
  });

  it("rejects making a category its own parent", async () => {
    repo.findById.mockResolvedValue(category({ id: "home" }));
    await expect(service.update("user", "home", { parentId: "home" }))
      .rejects.toMatchObject({ code: "INVALID_CATEGORY_PARENT" });
  });

  it("rejects moving a category beneath one of its descendants", async () => {
    const home = category({ id: "home" });
    const mortgage = category({ id: "mortgage", parentId: "home" });
    const extra = category({ id: "extra", parentId: "mortgage" });
    repo.findById.mockResolvedValue(home);
    repo.listByUser.mockResolvedValue([home, mortgage, extra]);
    await expect(service.update("user", "home", { parentId: "extra" }))
      .rejects.toMatchObject({ code: "CATEGORY_PARENT_CYCLE" });
  });

  it("stops safely when an existing tree already contains a cycle", async () => {
    const current = category({ id: "current" });
    const first = category({ id: "first", parentId: "second" });
    const second = category({ id: "second", parentId: "first" });
    repo.findById.mockResolvedValue(current);
    repo.listByUser.mockResolvedValue([current, first, second]);
    repo.update.mockResolvedValue(current);
    await expect(service.update("user", "current", { parentId: "first" })).resolves.toBe(current);
  });

  it("accepts a parent chain that ends outside the loaded active tree", async () => {
    const current = category({ id: "current" });
    const child = category({ id: "child", parentId: "archived-parent" });
    repo.findById.mockResolvedValue(current);
    repo.listByUser.mockResolvedValue([current, child]);
    repo.update.mockResolvedValue(current);
    await expect(service.update("user", "current", { parentId: "child" })).resolves.toBe(current);
  });

  it("updates and archives through the repository", async () => {
    const existing = category({ id: "home" });
    repo.findById.mockResolvedValue(existing);
    repo.update.mockResolvedValue({ ...existing, name: "Housing" });
    await service.update("user", "home", { name: "Housing" });
    await service.delete("user", "home");
    expect(repo.update).toHaveBeenCalledWith("user", "home", { name: "Housing" });
    expect(repo.delete).toHaveBeenCalledWith("user", "home");
  });
});
