import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { z } from "zod";

const logger = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("../../src/config/logger", () => ({ logger }));

import { errorMiddleware } from "../../src/middleware/error.middleware";
import { AppError } from "../../src/errors/AppError";
import { RepositoryError } from "../../src/errors/RepositoryError";

function harness() {
  const req = { method: "GET", url: "/finance" } as Request;
  const res = { status: vi.fn(), json: vi.fn() } as unknown as Response;
  vi.mocked(res.status).mockReturnValue(res);
  return { req, res };
}

describe("errorMiddleware", () => {
  beforeEach(() => vi.resetAllMocks());

  it("returns flattened validation errors", () => {
    const { req, res } = harness();
    const result = z.object({ amount: z.number().positive() }).safeParse({ amount: -1 });
    if (result.success) throw new Error("Expected validation failure");
    errorMiddleware(result.error, req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Validation failed", details: { amount: expect.any(Array) } });
  });

  it("returns a safe malformed JSON error", () => {
    const { req, res } = harness();
    const error = Object.assign(new SyntaxError("Unexpected token"), { status: 400 });
    errorMiddleware(error, req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Malformed JSON" });
  });

  it("returns operational app errors and logs only server failures", () => {
    const first = harness();
    errorMiddleware(new AppError("No", 404, "MISSING"), first.req, first.res, vi.fn());
    expect(first.res.json).toHaveBeenCalledWith({ error: "No", code: "MISSING" });
    expect(logger.error).not.toHaveBeenCalled();

    const second = harness();
    errorMiddleware(new AppError("Broken", 503, "DOWN"), second.req, second.res, vi.fn());
    expect(logger.error).toHaveBeenCalled();
  });

  it("hides repository details", () => {
    const { req, res } = harness();
    const cause = { secret: "do not leak" };
    errorMiddleware(new RepositoryError("query failed", "read", cause), req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Database operation failed" });
    expect(logger.error).toHaveBeenCalledWith({ err: cause, operation: "read" }, "Repository error");
  });

  it("hides and logs unexpected errors", () => {
    const { req, res } = harness();
    const error = new Error("secret");
    errorMiddleware(error, req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal server error" });
    expect(logger.error).toHaveBeenCalledWith({ err: error, method: "GET", url: "/finance" }, "Unhandled error");
  });
});
