import { describe, it, expect } from "vitest";
import { rememberShopOwner } from "../../lib/ownerDevice";
import {
  buildRetentionCohorts,
  computeLtvMetrics,
  computeMarginAnalytics,
  cohortsToCsv,
  marginsToCsv,
} from "./analyticsCohorts";

describe("analyticsCohorts", () => {
  const orders = [
    {
      id: "o1",
      createdAt: "2026-09-10T10:00:00Z",
      paymentStatus: "paid",
      customer: { email: "a@example.com" },
      total: 40,
      items: [{ id: "b1", title: "Book 1", price: 20, quantity: 2 }],
    },
    {
      id: "o2",
      createdAt: "2026-10-15T10:00:00Z",
      paymentStatus: "paid",
      customer: { email: "A@example.com" },
      total: 30,
      items: [{ id: "b2", title: "=SUM(1,2)", price: 30, quantity: 1 }],
    },
    {
      id: "o3",
      createdAt: "2026-09-20T10:00:00Z",
      paymentStatus: "paid",
      customer: { email: "b@example.com" },
      total: 20,
      items: [{ id: "b1", title: "Book 1", price: 20, quantity: 1 }],
    },
    {
      id: "o-practice",
      practice: true,
      createdAt: "2026-09-22T10:00:00Z",
      paymentStatus: "paid",
      customer: { email: "p@example.com" },
      total: 999,
      items: [],
    },
  ];

  it("builds retention cohorts and excludes practice orders", () => {
    const cohorts = buildRetentionCohorts(orders);
    expect(cohorts).toEqual([
      { cohortMonth: "2026-09", size: 2, retention: { m0: 100, m1: 50, m2: 0, m3: 0, m6: 0 } },
    ]);
  });

  it("computes LTV, repeat rate, and days to second order", () => {
    const ltv = computeLtvMetrics(orders);
    expect(ltv.uniqueCustomers).toBe(2);
    expect(ltv.repeatCustomers).toBe(1);
    expect(ltv.repeatRatePct).toBe(50);
    expect(ltv.avgLtv).toBe(45);
    expect(ltv.avgDaysToSecondOrder).toBe(35);
  });

  it("computes margin analytics and neutralizes CSV formula injection", () => {
    const margins = computeMarginAnalytics(orders, {
      b1: { costPrice: 8 },
      b2: { wholesaleCost: 12 },
    });
    expect(margins.grossRevenue).toBe(90);
    expect(margins.totalCogs).toBe(36);
    expect(margins.grossProfit).toBe(54);
    expect(margins.grossMarginPct).toBe(60);

    const mCsv = marginsToCsv(margins);
    expect(mCsv).toContain('"\'=SUM(1,2)"');
    const cCsv = cohortsToCsv(buildRetentionCohorts(orders));
    expect(cCsv).toContain('"2026-09","2","100","50"');
  });
});

describe("test purchases", () => {
  it("never count as customers or profit", () => {
    const rehearsal = [{ isTest: true }, { sandboxPayment: true }, { practiceOrder: true }].map((flag, n) => ({
      id: `t${n}`, createdAt: "2026-09-10T10:00:00Z", paymentStatus: "paid", customer: { email: `t${n}@example.com` },
      total: 40, items: [{ id: "b1", title: "Book 1", price: 40, quantity: 1 }], ...flag,
    }));
    expect(computeLtvMetrics(rehearsal).uniqueCustomers).toBe(0);
    expect(computeMarginAnalytics(rehearsal).grossRevenue).toBe(0);
    expect(buildRetentionCohorts(rehearsal)).toHaveLength(0);
  });
});

describe("the same money and people as the rest of the page", () => {
  const base = { paymentStatus: "paid", createdAt: "2026-10-01T02:00:00Z", customer: { email: "a@example.com" }, total: 40, items: [{ id: "b1", title: "Book 1", price: 50, quantity: 1 }], discount: 10 };

  it("takes refunds and discounts off what customers spent and what was earned", () => {
    const orders = [{ ...base, refundedAmountMinor: 2000 }];
    expect(computeLtvMetrics(orders).avgLtv).toBe(20);
    const m = computeMarginAnalytics(orders, { b1: { costPrice: 8 } });
    expect([m.grossRevenue, m.totalCogs, m.grossProfit]).toEqual([20, 8, 12]);
  });

  it("leaves out orders nobody has paid for", () => {
    const orders = [{ ...base, paymentStatus: undefined }, { ...base, paymentStatus: "pending" }];
    expect(computeLtvMetrics(orders).uniqueCustomers).toBe(0);
    expect(computeMarginAnalytics(orders).grossRevenue).toBe(0);
  });

  it("leaves out the owner's own orders", () => {
    rememberShopOwner("owner@example.com", "owner@example.com", null);
    expect(buildRetentionCohorts([{ ...base, customer: { email: "Owner@example.com" } }])).toEqual([]);
  });

  it("counts months on the shop's own calendar", () => {
    expect(buildRetentionCohorts([base])[0].cohortMonth).toBe("2026-09");
    expect(buildRetentionCohorts([{ ...base, createdAt: "2026-10-01" }])[0].cohortMonth).toBe("2026-10");
  });
});
