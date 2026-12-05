// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useProductFilters } from "../useProductFilter";
import type { Product } from "@/datatypes/productsType";

const makeProduct = (overrides: Partial<Product>): Product => ({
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

const products = [
  makeProduct({ idProduct: 1, nameProduct: "Mobile Legends", category: "Games" }),
  makeProduct({ idProduct: 2, nameProduct: "Valorant", category: "Games" }),
  makeProduct({ idProduct: 3, nameProduct: "Google Play", category: "Voucher" }),
  makeProduct({ idProduct: 4, nameProduct: "OVO", category: "E-Money" }),
];

afterEach(cleanup);

describe("useProductFilters", () => {
  it("returns every product and default filter state on render", () => {
    const { result } = renderHook(() => useProductFilters(products));

    expect(result.current.searchTerm).toBe("");
    expect(result.current.activeCategory).toBe("All");
    expect(result.current.filteredProducts).toEqual(products);
  });

  it("filters by search term case-insensitively", () => {
    const { result } = renderHook(() => useProductFilters(products));

    act(() => result.current.setSearchTerm("VAL"));

    expect(result.current.filteredProducts.map((p) => p.nameProduct)).toEqual([
      "Valorant",
    ]);
  });

  it("returns an empty list when no name matches the search", () => {
    const { result } = renderHook(() => useProductFilters(products));

    act(() => result.current.setSearchTerm("zzz"));

    expect(result.current.filteredProducts).toEqual([]);
  });

  it("filters by active category", () => {
    const { result } = renderHook(() => useProductFilters(products));

    act(() => result.current.setActiveCategory("Voucher"));

    expect(result.current.filteredProducts.map((p) => p.nameProduct)).toEqual([
      "Google Play",
    ]);
  });

  it("applies search and category together", () => {
    const { result } = renderHook(() => useProductFilters(products));

    act(() => {
      result.current.setSearchTerm("o");
      result.current.setActiveCategory("Games");
    });

    expect(result.current.filteredProducts.map((p) => p.nameProduct)).toEqual([
      "Mobile Legends",
      "Valorant",
    ]);
  });

  it("clears the category restriction when switching back to All", () => {
    const { result } = renderHook(() => useProductFilters(products));

    act(() => result.current.setActiveCategory("Voucher"));
    act(() => result.current.setActiveCategory("All"));

    expect(result.current.filteredProducts).toHaveLength(products.length);
  });

  it("handles an empty initial product list", () => {
    const { result } = renderHook(() => useProductFilters([]));

    expect(result.current.filteredProducts).toEqual([]);
  });
});
