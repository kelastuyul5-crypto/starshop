// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createQueryMock } from "@/test-utils/queryMock";
import type { NewsItem } from "@/datatypes/newsType";

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { from: vi.fn() },
}));

vi.mock("@/app/utils/client", () => ({
  createClient: () => supabaseMock,
}));

import { useNewsOperations } from "../useNewsOperations";

const news: NewsItem[] = [
  { idNews: 1, title: "Update", description: "Patch notes", imgUrl: "a.png", href: "/news/1" },
  { idNews: 2, title: "Event", description: "New event", imgUrl: "b.png", href: "/news/2" },
];

const formData: NewsItem = {
  idNews: 0,
  title: "Fresh",
  description: "Fresh news",
  imgUrl: "c.png",
  href: "/news/3",
};

const setup = () => {
  const showAlert = vi.fn();
  const closeAlert = vi.fn();
  const rendered = renderHook(() => useNewsOperations(showAlert, closeAlert));
  return { ...rendered, showAlert, closeAlert };
};

beforeEach(() => {
  supabaseMock.from.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useNewsOperations", () => {
  it("loads news on mount", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: news, error: null }));
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.newsList).toEqual(news);
    expect(supabaseMock.from).toHaveBeenCalledWith("News");
  });

  it("logs a fetch error and keeps an empty list", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    supabaseMock.from.mockReturnValue(
      createQueryMock({ data: null, error: { message: "fetch failed" } }),
    );
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.newsList).toEqual([]);
    expect(consoleError).toHaveBeenCalled();
  });

  it("treats missing data as an empty news list", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: null, error: null }));
    const { result } = setup();

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.newsList).toEqual([]);
  });

  it("creates news, refetches, and returns true", async () => {
    const fetchChain = createQueryMock({ data: news, error: null });
    const insertChain = createQueryMock({ error: null });
    const refreshChain = createQueryMock({
      data: [...news, { ...formData, idNews: 3 }],
      error: null,
    });
    supabaseMock.from
      .mockReturnValueOnce(fetchChain)
      .mockReturnValueOnce(insertChain)
      .mockReturnValueOnce(refreshChain);
    const { result, showAlert } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let success = false;
    await act(async () => {
      success = await result.current.saveNews(formData);
    });

    expect(success).toBe(true);
    expect(result.current.newsList).toHaveLength(3);
    expect(result.current.isSaving).toBe(false);
    expect(showAlert).toHaveBeenCalledWith(
      "success",
      "Success",
      "News created successfully.",
    );
  });

  it("updates existing news when an editing id is supplied", async () => {
    const fetchChain = createQueryMock({ data: news, error: null });
    const updateChain = createQueryMock({ error: null });
    const refreshChain = createQueryMock({ data: news, error: null });
    supabaseMock.from
      .mockReturnValueOnce(fetchChain)
      .mockReturnValueOnce(updateChain)
      .mockReturnValueOnce(refreshChain);
    const { result, showAlert } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let success = false;
    await act(async () => {
      success = await result.current.saveNews({ ...formData, idNews: 1 }, 1);
    });

    expect(success).toBe(true);
    expect(showAlert).toHaveBeenCalledWith(
      "success",
      "Success",
      "News updated successfully.",
    );
  });

  it("returns false and alerts when a save fails", async () => {
    supabaseMock.from
      .mockReturnValueOnce(createQueryMock({ data: news, error: null }))
      .mockReturnValueOnce(
        createQueryMock({ error: { message: "constraint violation" } }),
      );
    const { result, showAlert } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let success = true;
    await act(async () => {
      success = await result.current.saveNews(formData);
    });

    expect(success).toBe(false);
    expect(showAlert).toHaveBeenCalledWith(
      "error",
      "Save Failed",
      "constraint violation",
    );
  });

  it("deletes news and shows a delayed success alert", async () => {
    supabaseMock.from
      .mockReturnValueOnce(createQueryMock({ data: news, error: null }))
      .mockReturnValueOnce(createQueryMock({ error: null }));
    const { result, showAlert, closeAlert } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    vi.useFakeTimers();
    await act(async () => {
      await result.current.deleteNews(1);
    });

    expect(result.current.newsList.map((n) => n.idNews)).toEqual([2]);
    expect(closeAlert).toHaveBeenCalledTimes(1);
    expect(showAlert).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(showAlert).toHaveBeenCalledWith(
      "success",
      "Deleted!",
      "News article removed.",
    );
  });

  it("keeps the news list and alerts when deletion fails", async () => {
    supabaseMock.from
      .mockReturnValueOnce(createQueryMock({ data: news, error: null }))
      .mockReturnValueOnce(
        createQueryMock({ error: { message: "delete forbidden" } }),
      );
    const { result, showAlert, closeAlert } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    vi.useFakeTimers();
    await act(async () => {
      await result.current.deleteNews(1);
    });

    expect(result.current.newsList).toEqual(news);
    expect(closeAlert).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(showAlert).toHaveBeenCalledWith(
      "error",
      "Delete Failed",
      "delete forbidden",
    );
  });
});
