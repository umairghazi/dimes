import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import app, {
  disableFinanceCaching, healthHandler, httpLogLevel, serializeRequest, serializeResponse,
} from "../src/app";
import financeRoutes from "../src/routes/finance.routes";

describe("HTTP application", () => {
  it.each([
    [200, "info"], [399, "info"], [400, "warn"], [499, "warn"], [500, "error"], [503, "error"],
  ] as const)("maps status %s to %s logs", (statusCode, level) => {
    expect(httpLogLevel({}, { statusCode })).toBe(level);
  });

  it("serializes only safe request and response metadata", () => {
    expect(serializeRequest({ method: "POST", url: "/finance", secret: "hidden" } as never)).toEqual({ method: "POST", url: "/finance" });
    expect(serializeResponse({ statusCode: 201, secret: "hidden" } as never)).toEqual({ statusCode: 201 });
  });

  it("serves the health payload", () => {
    const res = { json: vi.fn() } as unknown as Response;
    healthHandler({} as Request, res);
    expect(res.json).toHaveBeenCalledWith({ status: "ok" });
  });

  it("disables caching for finance responses", () => {
    const res = { setHeader: vi.fn() } as unknown as Response;
    const next = vi.fn();
    disableFinanceCaching({} as Request, res, next as NextFunction);
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
    expect(next).toHaveBeenCalledWith();
  });

  it("constructs the Express app", () => {
    expect(app).toBeTypeOf("function");
    expect(app.get("trust proxy")).toBe(1);
  });

  it("registers the complete finance route contract", () => {
    const routes = (financeRoutes as unknown as { stack: Array<{ route?: { path: string; methods: Record<string, boolean> } }> }).stack
      .filter((layer) => layer.route)
      .map((layer) => `${Object.keys(layer.route!.methods)[0].toUpperCase()} ${layer.route!.path}`);
    expect(routes).toEqual([
      "GET /transactions", "POST /transactions/import", "POST /transactions", "PATCH /transactions/:id",
      "DELETE /transactions/:id", "GET /categories", "POST /categories", "PATCH /categories/:id",
      "DELETE /categories/:id", "GET /plans", "PUT /plans", "POST /plans/copy-previous", "DELETE /plans/:id", "GET /balance",
      "PUT /balance", "GET /summary", "GET /yearly-summary", "GET /range-summary",
    ]);
  });
});
