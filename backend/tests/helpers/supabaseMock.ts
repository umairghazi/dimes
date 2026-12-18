import { vi } from "vitest";

export interface QueryCall {
  method: string;
  args: unknown[];
}

export interface QueryResult {
  data?: unknown;
  error?: unknown;
}

export interface QueryBuilderMock extends PromiseLike<{ data: unknown; error: unknown }> {
  calls: QueryCall[];
  result: { data: unknown; error: unknown };
  [key: string]: unknown;
}

const fluentMethods = [
  "select", "eq", "is", "in", "gte", "lte", "order", "range", "insert", "update", "upsert", "delete", "single", "maybeSingle",
];

export function createSupabaseMock(results: QueryResult[]) {
  const queue = [...results];
  const builders: QueryBuilderMock[] = [];
  const from = vi.fn((_table: string) => {
    const configured = queue.shift() ?? {};
    const builder = {
      calls: [],
      result: { data: configured.data ?? null, error: configured.error ?? null },
      then(onFulfilled: (value: { data: unknown; error: unknown }) => unknown, onRejected?: (reason: unknown) => unknown) {
        return Promise.resolve(this.result).then(onFulfilled, onRejected);
      },
    } as QueryBuilderMock;
    fluentMethods.forEach((method) => {
      builder[method] = vi.fn((...args: unknown[]) => {
        builder.calls.push({ method, args });
        return builder;
      });
    });
    builders.push(builder);
    return builder;
  });
  return { db: { from }, from, builders };
}

export function calls(builder: QueryBuilderMock, method: string): unknown[][] {
  return builder.calls.filter((call) => call.method === method).map((call) => call.args);
}
