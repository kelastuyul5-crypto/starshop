// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { createQueryMock } from "@/test-utils/queryMock";

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { from: vi.fn() },
}));

vi.mock("@/app/utils/client", () => ({
  createClient: () => supabaseMock,
}));

import { useTransactions } from "../useTransaction";

const rows = [
  { idTopup: 1, status: "success", price: 10000 },
  { idTopup: 2, status: "pending", price: 20000 },
  { idTopup: 3, status: "FAILED", price: 30000 },
];

beforeEach(() => {
  supabaseMock.from.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useTransactions", () => {
  it("loads every transaction for the All tab", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: rows, error: null }));

    const { result } = renderHook(() => useTransactions("All"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.transactions).toHaveLength(3);
    expect(supabaseMock.from).toHaveBeenCalledWith("topup");
  });

  it("filters transactions by tab case-insensitively", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: rows, error: null }));

    const { result } = renderHook(() => useTransactions("Success"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.transactions.map((t) => t.idTopup)).toEqual([1]);
  });

  it("filters the FAILED tab despite mixed casing", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: rows, error: null }));

    const { result } = renderHook(() => useTransactions("failed"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.transactions.map((t) => t.idTopup)).toEqual([3]);
  });

  it("falls back to an empty array when data is null", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: null, error: null }));

    const { result } = renderHook(() => useTransactions("All"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.transactions).toEqual([]);
  });

  it("logs the query error and stops loading", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    supabaseMock.from.mockReturnValue(
      createQueryMock({ data: null, error: { message: "network" } }),
    );

    const { result } = renderHook(() => useTransactions("All"));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.transactions).toEqual([]);
    expect(consoleError).toHaveBeenCalled();
  });

  it("refetches when the active tab changes", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: rows, error: null }));

    const { result, rerender } = renderHook(
      ({ tab }: { tab: string }) => useTransactions(tab),
      { initialProps: { tab: "All" } },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.transactions).toHaveLength(3);

    rerender({ tab: "pending" });

    await waitFor(() =>
      expect(result.current.transactions.map((t) => t.idTopup)).toEqual([2]),
    );
  });
});
