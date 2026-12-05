import { describe, expect, it } from "vitest";
import { getCategories } from "../getcategory";
import type { Product } from "@/datatypes/productsType";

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

describe("getCategories", () => {
  it("returns only All for an empty product list", () => {
    expect(getCategories([])).toEqual(["All"]);
  });

  it("returns All followed by a single category", () => {
    expect(getCategories([makeProduct()])).toEqual(["All", "Games"]);
  });

  it("keeps distinct categories in first-seen order", () => {
    const products = [
      makeProduct({ idProduct: 1, category: "Games" }),
      makeProduct({ idProduct: 2, category: "Voucher" }),
      makeProduct({ idProduct: 3, category: "E-Money" }),
    ];

    expect(getCategories(products)).toEqual(["All", "Games", "Voucher", "E-Money"]);
  });

  it("removes duplicate categories", () => {
    const products = [
      makeProduct({ idProduct: 1, category: "Games" }),
      makeProduct({ idProduct: 2, category: "Games" }),
      makeProduct({ idProduct: 3, category: "Voucher" }),
    ];

    expect(getCategories(products)).toEqual(["All", "Games", "Voucher"]);
  });

  it("preserves the order of first appearance", () => {
    const products = [
      makeProduct({ idProduct: 1, category: "Voucher" }),
      makeProduct({ idProduct: 2, category: "Games" }),
      makeProduct({ idProduct: 3, category: "Voucher" }),
    ];

    expect(getCategories(products)).toEqual(["All", "Voucher", "Games"]);
  });

  it("always places All first even when a product uses that name", () => {
    expect(getCategories([makeProduct({ category: "Lainnya" })])[0]).toBe("All");
  });
});
