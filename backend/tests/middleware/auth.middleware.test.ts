import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  getSupabaseAuthClient: vi.fn(),
  createSupabaseUserClient: vi.fn(),
}));

vi.mock("../../src/integrations/supabase/supabase.client", () => ({
  getSupabaseAuthClient: mocks.getSupabaseAuthClient,
  createSupabaseUserClient: mocks.createSupabaseUserClient,
}));

import { authenticate } from "../../src/middleware/auth.middleware";

function request(authorization?: string) {
  return { headers: authorization ? { authorization } : {} } as Request;
}

describe("authenticate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSupabaseAuthClient.mockReturnValue({ auth: { getUser: mocks.getUser } });
    mocks.createSupabaseUserClient.mockReturnValue({ kind: "user-client" });
  });

  it.each([undefined, "Basic abc", "bearer token", "Bearer"])("rejects malformed authorization: %s", async (header) => {
    const next = vi.fn();
    await authenticate(request(header), {} as Response, next as NextFunction);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401, code: "UNAUTHORIZED" }));
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("rejects auth errors and missing users", async () => {
    const next = vi.fn();
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: new Error("bad") });
    await authenticate(request("Bearer bad"), {} as Response, next as NextFunction);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));

    next.mockClear();
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    await authenticate(request("Bearer missing"), {} as Response, next as NextFunction);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it("converts unexpected auth-client failures to unauthorized", async () => {
    mocks.getUser.mockRejectedValue(new Error("network"));
    const next = vi.fn();
    await authenticate(request("Bearer token"), {} as Response, next as NextFunction);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: "Invalid or expired token", statusCode: 401 }));
  });

  it("attaches the authenticated identity and scoped client", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user", email: undefined } }, error: null });
    const req = request("Bearer secret");
    const next = vi.fn();
    await authenticate(req, {} as Response, next as NextFunction);
    expect(mocks.getUser).toHaveBeenCalledWith("secret");
    expect(mocks.createSupabaseUserClient).toHaveBeenCalledWith("secret");
    expect(req.user).toEqual({ id: "user", email: "" });
    expect(req.supabase).toEqual({ kind: "user-client" });
    expect(next).toHaveBeenCalledWith();
  });
});
