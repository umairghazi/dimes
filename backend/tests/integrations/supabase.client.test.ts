import { beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({ createClient }));

describe("Supabase clients", () => {
  beforeEach(() => {
    vi.resetModules();
    createClient.mockReset();
    createClient.mockImplementation((_url, _key, options) => ({ options }));
  });

  it("caches the unscoped auth client", async () => {
    const { getSupabaseAuthClient } = await import("../../src/integrations/supabase/supabase.client");
    const first = getSupabaseAuthClient();
    const second = getSupabaseAuthClient();
    expect(first).toBe(second);
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient).toHaveBeenCalledWith("https://example.supabase.co", "test-anon-key", {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  });

  it("creates a user-scoped client with the bearer token", async () => {
    const { createSupabaseUserClient } = await import("../../src/integrations/supabase/supabase.client");
    createSupabaseUserClient("secret");
    expect(createClient).toHaveBeenCalledWith("https://example.supabase.co", "test-anon-key", {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: "Bearer secret" } },
    });
  });
});
