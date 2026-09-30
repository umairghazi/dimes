import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BaseRepository } from "../../src/repositories/BaseRepository";
import { RepositoryError } from "../../src/errors/RepositoryError";

class TestRepository extends BaseRepository {
  constructor() { super("things", { from: () => ({}) } as unknown as SupabaseClient); }
  run<T>(query: PromiseLike<{ data: unknown; error: unknown }>) { return this.execute<T>("read things", query); }
  runEmpty(query: PromiseLike<{ error: unknown }>) { return this.executeEmpty("delete things", query); }
}

describe("BaseRepository", () => {
  const repo = new TestRepository();

  it("returns query data", async () => {
    await expect(repo.run<string>(Promise.resolve({ data: "ok", error: null }))).resolves.toBe("ok");
  });

  it("wraps query failures with repository context", async () => {
    const cause = { message: "database down" };
    await expect(repo.run(Promise.resolve({ data: null, error: cause }))).rejects.toEqual(
      expect.objectContaining({ operation: "read things", cause }),
    );
    await expect(repo.runEmpty(Promise.resolve({ error: cause }))).rejects.toMatchObject({ operation: "delete things", cause });
  });

  it("completes empty operations", async () => {
    await expect(repo.runEmpty(Promise.resolve({ error: null }))).resolves.toBeUndefined();
  });
});
