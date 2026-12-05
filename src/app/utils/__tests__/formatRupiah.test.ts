import { describe, expect, it } from "vitest";
import { formatRupiah } from "../formatRupiah";

const RP = "Rp\u00A0";

describe("formatRupiah", () => {
  it("formats a normal positive amount with Indonesian grouping", () => {
    expect(formatRupiah(1234567)).toBe(`${RP}1.234.567`);
  });

  it("formats zero", () => {
    expect(formatRupiah(0)).toBe(`${RP}0`);
  });

  it("formats a negative amount", () => {
    expect(formatRupiah(-5000)).toBe(`-Rp\u00A05.000`);
  });

  it("coerces numeric strings", () => {
    expect(formatRupiah("250000")).toBe(`${RP}250.000`);
  });

  it("keeps the locale decimal separator for fractional values", () => {
    expect(formatRupiah(12.6)).toBe(`${RP}12,6`);
  });

  it("produces RpNaN for non-numeric strings", () => {
    expect(formatRupiah("abc")).toBe("RpNaN");
  });

  it("coerces null to zero and undefined to NaN", () => {
    expect(formatRupiah(null)).toBe(`${RP}0`);
    expect(formatRupiah(undefined)).toBe("RpNaN");
  });

  it("formats a large amount with grouping", () => {
    expect(formatRupiah(1000000000)).toBe(`${RP}1.000.000.000`);
  });
});
