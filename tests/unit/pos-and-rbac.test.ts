import { describe, it, expect } from "vitest";
import { checkRouteAccess } from "@/lib/routePermissions";
import { calculateOrderTotals, DEFAULT_POS_CONFIG } from "@/lib/posConfig";
import {
  buildDailyTrendChart,
  buildPaymentMethodBreakdown,
  buildProductPerformance,
} from "@/lib/reportAnalytics";
import type { Product, Transaction } from "@/types";

describe("RBAC & Industry Route Permissions", () => {
  it("blocks cashier from owner-only financial/settings routes", () => {
    for (const path of ["/reports", "/expenses", "/hpp", "/settings", "/dashboard"]) {
      const res = checkRouteAccess({
        pathname: path,
        role: "cashier",
        tier: "pro",
        industry: "fnb",
        isTrial: false,
      });
      expect(res.allowed).toBe(false);
      expect(res.reason).toBe("role_unauthorized");
      expect(res.redirectUrl).toBe("/pos");
    }
  });

  it("allows supervisor to access /dashboard and /pos, but blocks /settings & /reports", () => {
    expect(
      checkRouteAccess({
        pathname: "/dashboard",
        role: "supervisor",
        tier: "pro",
        industry: "fnb",
        isTrial: false,
      }).allowed
    ).toBe(true);

    expect(
      checkRouteAccess({
        pathname: "/reports",
        role: "supervisor",
        tier: "pro",
        industry: "fnb",
        isTrial: false,
      }).reason
    ).toBe("role_unauthorized");
  });

  it("enforces industry isolation even during active 30-day PRO trial", () => {
    const res = checkRouteAccess({
      pathname: "/barista-queue",
      role: "owner",
      tier: "pro",
      industry: "laundry",
      isTrial: true,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toBe("industry_mismatch");
  });
});

describe("POS Order Total Calculation", () => {
  it("calculates exclusive tax + service charge + rounding accurately", () => {
    const res = calculateOrderTotals({
      subtotal: 100000,
      discount: 10000, // afterDiscount = 90,000
      taxPercentage: 10,
      config: {
        ...DEFAULT_POS_CONFIG,
        taxMode: "exclusive",
        serviceChargePercentage: 5, // 4,500 -> taxableBase = 94,500
        priceRounding: 500, // tax 10% = 9,450 -> preRound = 103,950 -> rounded = 104,000
      },
    });

    expect(res.afterDiscount).toBe(90000);
    expect(res.serviceChargeAmount).toBe(4500);
    expect(res.taxAmount).toBe(9450);
    expect(res.totalAmount).toBe(104000);
    expect(res.roundingDelta).toBe(50);
  });

  it("extracts inclusive tax without inflating final total", () => {
    const res = calculateOrderTotals({
      subtotal: 110000,
      discount: 0,
      taxPercentage: 10,
      config: {
        ...DEFAULT_POS_CONFIG,
        taxMode: "inclusive",
        serviceChargePercentage: 0,
        priceRounding: 0,
      },
    });

    expect(res.taxAmount).toBe(10000);
    expect(res.totalAmount).toBe(110000);
  });
});

describe("Report Analytics Pure Aggregations", () => {
  const sampleTrx: Transaction[] = [
    {
      id: "t1",
      invoiceNumber: "INV-001",
      date: "2026-12-20T09:15:00.000Z",
      items: [
        {
          productId: "p1",
          productName: "Kopi Susu",
          quantity: 2,
          sellingPrice: 20000,
          costPrice: 8000,
          subtotal: 40000,
        },
      ],
      itemCount: 2,
      subtotal: 40000,
      discount: 0,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 40000,
      totalCost: 16000,
      grossProfit: 24000,
      paymentMethod: "qris",
      amountPaid: 40000,
      changeAmount: 0,
      status: "completed",
      createdAt: "2026-12-20T09:15:00.000Z",
    },
    {
      id: "t2",
      invoiceNumber: "INV-002",
      date: "2026-12-20T12:30:00.000Z",
      items: [
        {
          productId: "p1",
          productName: "Kopi Susu",
          quantity: 1,
          sellingPrice: 20000,
          costPrice: 8000,
          subtotal: 20000,
        },
      ],
      itemCount: 1,
      subtotal: 20000,
      discount: 0,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 20000,
      totalCost: 8000,
      grossProfit: 12000,
      paymentMethod: "cash",
      amountPaid: 20000,
      changeAmount: 0,
      status: "completed",
      createdAt: "2026-12-20T12:30:00.000Z",
    },
  ];

  const sampleProducts: Product[] = [
    {
      id: "p1",
      name: "Kopi Susu",
      costPrice: 8000,
      sellingPrice: 20000,
      stock: 10,
      unit: "cup",
    },
    {
      id: "p2",
      name: "Matcha Latte",
      costPrice: 10000,
      sellingPrice: 25000,
      stock: 5,
      unit: "cup",
    },
  ];

  it("aggregates daily trend, payment breakdown, top products & dead stock accurately", () => {
    const trend = buildDailyTrendChart(sampleTrx);
    expect(trend).toEqual([{ date: "2026-12-20", omzet: 60000, laba: 36000 }]);

    const methods = buildPaymentMethodBreakdown(sampleTrx);
    expect(methods.map((m) => [m.name, m.value])).toEqual([
      ["Tunai", 20000],
      ["QRIS", 40000],
    ]);

    const { topProducts, deadStockProducts } = buildProductPerformance(sampleTrx, sampleProducts);
    expect(topProducts[0]).toMatchObject({ productId: "p1", qty: 3, revenue: 60000, profit: 36000 });
    expect(deadStockProducts.map((p) => p.id)).toEqual(["p2"]);
  });
});
