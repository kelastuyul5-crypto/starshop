import { vi } from "vitest";

export interface QueryResult {
  data?: unknown;
  error?: unknown;
  count?: number | null;
}

type QueryChain = Record<string, unknown> & {
  then: (onFulfilled?: (value: QueryResult) => unknown, onRejected?: (reason: unknown) => unknown) => Promise<unknown>;
};

const CHAIN_METHODS = [
  "select",
  "eq",
  "neq",
  "order",
  "limit",
  "insert",
  "update",
  "delete",
  "single",
  "maybeSingle",
] as const;

export function createQueryMock(result: QueryResult): QueryChain {
  const query: Record<string, unknown> = {};

  for (const method of CHAIN_METHODS) {
    query[method] = vi.fn(() => query);
  }

  query.then = (
    onFulfilled?: (value: QueryResult) => unknown,
    onRejected?: (reason: unknown) => unknown,
  ) => Promise.resolve(result).then(onFulfilled, onRejected);

  return query as QueryChain;
}
