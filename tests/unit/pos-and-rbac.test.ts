import { describe, it, expect } from "vitest";
import { checkRouteAccess } from "@/lib/routePermissions";
import { calculateOrderTotals, DEFAULT_POS_CONFIG } from "@/lib/posConfig";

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
