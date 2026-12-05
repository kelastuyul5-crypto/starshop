// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { createQueryMock } from "@/test-utils/queryMock";
import type { Product } from "@/datatypes/productsType";

const { supabaseMock, refreshMock } = vi.hoisted(() => ({
  supabaseMock: { from: vi.fn() },
  refreshMock: vi.fn(),
}));

vi.mock("@/app/utils/client", () => ({
  createClient: () => supabaseMock,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

import { useProductOperations } from "../useProductOperations";

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  idProduct: 1,
  nameProduct: "Mobile Legends",
  developer: "Moonton",
  imgUrl: "icon.png",
  imgAlt: "Mobile Legends",
  href: "/Topup/1",
  category: "Games",
  amount: ["86 Diamonds"],
  price: [20000],
  sideImgUrl: "side.png",
  sideImgAlt: "Banner",
  itemName: "Diamonds",
  ...overrides,
});

const initialProducts = [
  makeProduct({ idProduct: 1, nameProduct: "Mobile Legends" }),
  makeProduct({ idProduct: 2, nameProduct: "Valorant" }),
];

const setup = () => {
  const showAlert = vi.fn();
  const closeAlert = vi.fn();
  const rendered = renderHook(() =>
    useProductOperations(initialProducts, showAlert, closeAlert),
  );
  return { ...rendered, showAlert, closeAlert };
};

beforeEach(() => {
  supabaseMock.from.mockReset();
  refreshMock.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useProductOperations", () => {
  it("exposes the initial products and idle saving state", () => {
    const { result } = setup();

    expect(result.current.products).toEqual(initialProducts);
    expect(result.current.isSaving).toBe(false);
  });

  it("deletes a product, refreshes the router, and shows a delayed success alert", async () => {
    vi.useFakeTimers();
    supabaseMock.from.mockReturnValue(createQueryMock({ error: null }));
    const { result, showAlert, closeAlert } = setup();

    await act(async () => {
      await result.current.deleteProduct(1);
    });

    expect(result.current.products.map((p) => p.idProduct)).toEqual([2]);
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(closeAlert).toHaveBeenCalledTimes(1);
    expect(showAlert).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(showAlert).toHaveBeenCalledWith(
      "success",
      "Deleted!",
      "Product has been successfully deleted.",
    );
    expect(result.current.isSaving).toBe(false);
  });

  it("reports a foreign-key conflict when deleting an in-use product", async () => {
    vi.useFakeTimers();
    supabaseMock.from.mockReturnValue(
      createQueryMock({ error: { code: "23503", message: "violates fk" } }),
    );
    const { result, showAlert, closeAlert } = setup();

    await act(async () => {
      await result.current.deleteProduct(1);
    });

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current.products).toEqual(initialProducts);
    expect(closeAlert).toHaveBeenCalledTimes(1);
    expect(showAlert).toHaveBeenCalledWith(
      "error",
      "Cannot Delete",
      "This product is used in transaction history.",
    );
  });

  it("reports a generic delete error", async () => {
    vi.useFakeTimers();
    supabaseMock.from.mockReturnValue(
      createQueryMock({ error: { message: "database offline" } }),
    );
    const { result, showAlert } = setup();

    await act(async () => {
      await result.current.deleteProduct(1);
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(showAlert).toHaveBeenCalledWith(
      "error",
      "Delete Failed",
      "database offline",
    );
  });

  it("updates a product and returns true", async () => {
    const updated = makeProduct({ idProduct: 2, nameProduct: "Valorant Prime" });
    supabaseMock.from.mockReturnValue(
      createQueryMock({ data: [updated], error: null }),
    );
    const { result, showAlert } = setup();

    let success = false;
    await act(async () => {
      success = await result.current.updateProduct(updated);
    });

    expect(success).toBe(true);
    expect(
      result.current.products.find((p) => p.idProduct === 2)?.nameProduct,
    ).toBe("Valorant Prime");
    expect(showAlert).toHaveBeenCalledWith(
      "success",
      "Updated!",
      "Product details updated.",
    );
  });

  it("returns false when the product to update does not exist", async () => {
    supabaseMock.from.mockReturnValue(createQueryMock({ data: [], error: null }));
    const { result, showAlert } = setup();

    let success = true;
    await act(async () => {
      success = await result.current.updateProduct(makeProduct({ idProduct: 99 }));
    });

    expect(success).toBe(false);
    expect(showAlert).toHaveBeenCalledWith(
      "error",
      "Update Failed",
      "Product not found.",
    );
  });

  it("returns false when the update query errors", async () => {
    supabaseMock.from.mockReturnValue(
      createQueryMock({ data: null, error: { message: "update failed" } }),
    );
    const { result, showAlert } = setup();

    let success = true;
    await act(async () => {
      success = await result.current.updateProduct(makeProduct());
    });

    expect(success).toBe(false);
    expect(showAlert).toHaveBeenCalledWith(
      "error",
      "Update Failed",
      "update failed",
    );
  });

  it("creates a product, generates its href, and returns true", async () => {
    const inserted = makeProduct({ idProduct: 5, nameProduct: "New Game" });
    const insertChain = createQueryMock({ data: inserted, error: null });
    const hrefChain = createQueryMock({ error: null });
    supabaseMock.from
      .mockReturnValueOnce(insertChain)
      .mockReturnValueOnce(hrefChain);
    const { result, showAlert } = setup();

    let success = false;
    await act(async () => {
      success = await result.current.createProduct({
        nameProduct: inserted.nameProduct,
        developer: inserted.developer,
        category: inserted.category,
        itemName: inserted.itemName,
        imgUrl: inserted.imgUrl,
        sideImgUrl: inserted.sideImgUrl,
        imgAlt: inserted.imgAlt,
        sideImgAlt: inserted.sideImgAlt,
        href: inserted.href,
        amount: inserted.amount,
        price: inserted.price,
      });
    });

    expect(success).toBe(true);
    const created = result.current.products.find((p) => p.idProduct === 5);
    expect(created?.href).toBe("/Topup/5");
    expect(showAlert).toHaveBeenCalledWith(
      "success",
      "Created!",
      "New product added to catalog.",
    );
  });

  it("appends a created product even when the insert returns no id", async () => {
    const insertChain = createQueryMock({
      data: { nameProduct: "No Id Product" },
      error: null,
    });
    supabaseMock.from.mockReturnValueOnce(insertChain);
    const { result, showAlert } = setup();

    let success = false;
    await act(async () => {
      success = await result.current.createProduct({
        nameProduct: "No Id Product",
        developer: "Dev",
        category: "Games",
        itemName: "Diamonds",
        imgUrl: "icon.png",
        sideImgUrl: "",
        imgAlt: "No Id Product",
        sideImgAlt: "Banner",
        href: "",
        amount: [],
        price: [],
      });
    });

    expect(success).toBe(true);
    expect(result.current.products).toHaveLength(initialProducts.length + 1);
    expect(supabaseMock.from).toHaveBeenCalledTimes(1);
    expect(showAlert).toHaveBeenCalledWith(
      "success",
      "Created!",
      "New product added to catalog.",
    );
  });

  it("returns false when creating a product fails", async () => {
    supabaseMock.from.mockReturnValue(
      createQueryMock({ data: null, error: { message: "insert failed" } }),
    );
    const { result, showAlert } = setup();

    let success = true;
    await act(async () => {
      success = await result.current.createProduct({
        nameProduct: "Broken",
        developer: "Dev",
        category: "Games",
        itemName: "Diamonds",
        imgUrl: "icon.png",
        sideImgUrl: "",
        imgAlt: "Broken",
        sideImgAlt: "Banner",
        href: "",
        amount: [],
        price: [],
      });
    });

    expect(success).toBe(false);
    expect(showAlert).toHaveBeenCalledWith(
      "error",
      "Creation Failed",
      "insert failed",
    );
  });
});
