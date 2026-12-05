import { describe, expect, it, vi } from "vitest";
import { CheckCircle, Clock, CreditCard, Gamepad2 } from "lucide-react";
import { getStatsList } from "../dashboardStats";

const buildConfig = (overrides: Partial<Parameters<typeof getStatsList>[0]> = {}) => ({
  userRole: "admin",
  totalRevenue: 1500000,
  pendingCount: 3,
  successCount: 3,
  transactionsCount: 4,
  productCount: 12,
  formatRupiah: (value: number) => `Rp ${value}`,
  ...overrides,
});

describe("getStatsList", () => {
  it("returns four stat cards in the expected order", () => {
    const stats = getStatsList(buildConfig());

    expect(stats).toHaveLength(4);
    expect(stats.map((stat) => stat.title)).toEqual([
      "Total Revenue",
      "Pending Orders",
      "Success Transactions",
      "Active Products",
    ]);
  });

  it("calculates the success rate for a normal dataset", () => {
    const stats = getStatsList(buildConfig({ successCount: 3, transactionsCount: 4 }));

    expect(stats[2].trend).toBe("75.0% Success Rate");
  });

  it("uses the zero branch when there are no transactions", () => {
    const stats = getStatsList(
      buildConfig({ successCount: 0, transactionsCount: 0 }),
    );

    expect(stats[2].trend).toBe("0% Success Rate");
  });

  it("reports a 0.0% rate when there are transactions but no successes", () => {
    const stats = getStatsList(
      buildConfig({ successCount: 0, transactionsCount: 5 }),
    );

    expect(stats[2].trend).toBe("0.0% Success Rate");
  });

  it("reports 100.0% when every transaction succeeded", () => {
    const stats = getStatsList(
      buildConfig({ successCount: 2, transactionsCount: 2 }),
    );

    expect(stats[2].trend).toBe("100.0% Success Rate");
  });

  it("delegates revenue formatting to the injected formatter", () => {
    const formatRupiah = vi.fn((value: number) => `<${value}>`);
    const stats = getStatsList(buildConfig({ totalRevenue: 4200000, formatRupiah }));

    expect(formatRupiah).toHaveBeenCalledWith(4200000);
    expect(stats[0].value).toBe("<4200000>");
    expect(stats[0].trend).toBe("Calculated from 'Success' orders only");
  });

  it("formats pending orders and product counts", () => {
    const stats = getStatsList(buildConfig({ pendingCount: 7, productCount: 34 }));

    expect(stats[1].value).toBe("7 Orders");
    expect(stats[1].trend).toBe("Needs immediate attention");
    expect(stats[3].value).toBe("34 Product Items");
    expect(stats[3].trend).toBe("Total product in catalog");
  });

  it("exposes the expected icons, colors, and restriction flag", () => {
    const stats = getStatsList(buildConfig());

    expect(stats[0].icon).toBe(CreditCard);
    expect(stats[1].icon).toBe(Clock);
    expect(stats[2].icon).toBe(CheckCircle);
    expect(stats[3].icon).toBe(Gamepad2);

    expect(stats.map((stat) => stat.color)).toEqual([
      "blue",
      "yellow",
      "green",
      "purple",
    ]);
    expect(stats[0].isRestricted).toBe(false);
  });

  it("produces the same cards for a non-admin role", () => {
    const admin = getStatsList(buildConfig({ userRole: "admin" }));
    const user = getStatsList(buildConfig({ userRole: "user" }));

    expect(user.map((stat) => stat.title)).toEqual(admin.map((stat) => stat.title));
  });
});
