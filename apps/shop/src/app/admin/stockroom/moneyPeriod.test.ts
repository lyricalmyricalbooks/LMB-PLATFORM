import { describe, expect, it } from "vitest";
import { inMoneyPeriod, narrowModel, periodKey, quarterWords } from "./moneyPeriod";

describe("money period", () => {
  it("matches a whole year or one quarter", () => {
    expect(inMoneyPeriod("2026-05-02", "2026")).toBe(true);
    expect(inMoneyPeriod("2026-05-02", "2026-Q2")).toBe(true);
    expect(inMoneyPeriod("2026-07-01", "2026-Q2")).toBe(false);
    expect(inMoneyPeriod("2025-05-02", "2026-Q2")).toBe(false);
    expect(inMoneyPeriod("2026-05-31", "2026-05")).toBe(true);
    expect(inMoneyPeriod("2026-06-01", "2026-05")).toBe(false);
    expect(inMoneyPeriod("", "all")).toBe(true);
    expect(periodKey("2026", "")).toBe("2026");
    expect(periodKey("2026", "Q4")).toBe("2026-Q4");
    expect(quarterWords("Q2")).toBe("Apr to Jun");
  });
  it("narrows a year's model to a quarter", () => {
    const quarter = [4, 5, 6].flatMap((m) => [
      { date: `2026-0${m}-01`, sourceType: "sale", qty: 2, isIncome: true, baseAmount: m - 1 },
      { date: `2026-0${m}-02`, sourceType: "bookExpense", isIncome: false, baseAmount: 1 },
    ]);
    const model = {
      rows: [{ date: "2026-02-01", sourceType: "sale", isIncome: true, baseAmount: 87 }, ...quarter],
      buckets: ["01", "02", "03", "04", "05", "06"].map((m, i) => ({ key: `2026-${m}`, label: m, income: i, expense: 1 })),
      summary: { sales: 99, deltas: { sales: 1 }, prevYear: "2025" }, categories: { list: [] },
    };
    const q = narrowModel(model, "2026-Q2", (rows) => ({ list: rows }));
    expect(q.rows).toEqual(quarter);
    expect(q.summary).toMatchObject({ txnCount: 3, unitsSold: 6, avgSale: 4, net: 9 });
    expect(q.summary.sales).toBe(3 + 4 + 5);
    expect(q.summary.expenses).toBe(3);
    expect(q.summary.deltas).toBeNull();
    expect(narrowModel(model, "2026", () => ({ list: [] }))).toBe(model);
  });
});
