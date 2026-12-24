import { describe, expect, test } from "vitest";
import { cardFeeExpenseId, cardFeeRows, cardFeesForYear, isAutoLine, withCardFees } from "./cardFees";
import { sourcesOf, taxCenterModel } from "./moneyReports";
import type { StockroomRecords } from "./stockroomData";

const orders = [
  { paymentStatus: "paid", createdAt: "2026-03-02T15:00:00Z", fee: 145, platformFee: 25, expectedCurrency: "CAD" },
  { paymentStatus: "refunded", paidAt: "2026-07-01T15:00:00Z", fee: 59, expectedCurrency: "CAD" },
  { paymentStatus: "paid", createdAt: "2026-05-01T15:00:00Z", fee: 90, expectedCurrency: "USD" },
  { paymentStatus: "paid", createdAt: "2025-12-01T15:00:00Z", fee: 999, expectedCurrency: "CAD" },
  { paymentStatus: "paid", createdAt: "2026-05-01T15:00:00Z", fee: 999, isTest: true },
  { paymentStatus: "unpaid", createdAt: "2026-05-01T15:00:00Z", fee: 999 },
  { paymentStatus: "paid", createdAt: "2026-06-01T15:00:00Z", stripePaymentIntentId: "pi_1" },
];

describe("card fees for the year", () => {
  test("adds the year's real paid orders per currency, and counts fees not known yet", () => {
    expect(cardFeesForYear(orders, "2026")).toEqual({
      lines: [{ currency: "CAD", feeMinor: 204, platformMinor: 25, orders: 2 }, { currency: "USD", feeMinor: 90, platformMinor: 0, orders: 1 }],
      missing: 1,
    });
  });
  test("a fee of null is not known yet, never nothing", () => {
    expect(cardFeesForYear([{ paymentStatus: "paid", createdAt: "2026-06-01T15:00:00Z", fee: null, stripePaymentIntentId: "pi_2" }], "2026")).toEqual({ lines: [], missing: 1 });
  });
});

describe("card fees in the books", () => {
  const same = (amount: number) => amount;
  test("one cost line a month and currency, from real paid orders only", () => {
    expect(cardFeeRows(orders).map((r) => [r.id, r.date, r.amount])).toEqual([
      ["card-fees-2025-12-CAD", "2025-12-01", 9.99], ["card-fees-2026-03-CAD", "2026-03-02", 1.45],
      ["card-fees-2026-05-USD", "2026-05-01", 0.9], ["card-fees-2026-07-CAD", "2026-07-01", 0.59],
    ]);
  });
  test("a yearly cost logged with the old button steps aside, so no fee counts twice", () => {
    const logged = { id: cardFeeExpenseId("2026", "CAD"), amount: 2.04, baseAmount: 2.04, date: "2026-11-11" }, rent = { id: 1, amount: 500, date: "2026-01-01" };
    const before = { businessExpenses: [logged, rent] };
    const after = withCardFees(before, cardFeeRows(orders), same);
    expect(after.businessExpenses).not.toContain(logged);
    expect(after.businessExpenses).toContain(rent);
    expect(after.businessExpenses.filter(isAutoLine)).toHaveLength(4);
    expect(before.businessExpenses).toHaveLength(2);
  });
  test("a light month of card fees is never a cost someone forgot", () => {
    const every = Array.from({ length: 12 }, (_, i) => ({ paymentStatus: "paid", createdAt: `2026-${String(i + 1).padStart(2, "0")}-05T15:00:00Z`, fee: i === 5 ? 20 : 2000, expectedCurrency: "CAD" }));
    const records = { books: [], states: {}, taxCenter: { businessExpenses: [] }, cardFees: cardFeeRows(every) } as unknown as StockroomRecords;
    const { gaps } = taxCenterModel(sourcesOf(records), "2026", new Date("2026-12-24T17:00:00Z")).gaps;
    expect(gaps.filter((g) => g.category === "Sales Processing Fees")).toEqual([]);
  });
  test("without orders the owner's own costs stay as they are", () => {
    const tc = { businessExpenses: [{ id: cardFeeExpenseId("2026", "CAD") }] };
    expect(withCardFees(tc, [], same)).toBe(tc);
  });
  test("a fee with no exchange rate yet says so instead of counting one for one", () => {
    const row = withCardFees({}, cardFeeRows(orders), (n, cur) => (cur === "USD" ? null : n)).businessExpenses.find((r: any) => r.currency === "USD");
    expect(row).toMatchObject({ baseAmount: null, fxMissing: true });
  });
});
