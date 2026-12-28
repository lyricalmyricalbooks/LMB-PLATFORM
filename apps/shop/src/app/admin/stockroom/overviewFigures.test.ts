import { describe, expect, it } from "vitest";

import { cardFeeRows } from "./cardFees";
import { monthFlow } from "./moneyReports";
import { channelProfit, monthViews, nextJobs, profitSteps, taxPotOf, withTaxAside, withTaxPercent } from "./overviewFigures";
import { yearFigures } from "./yearReport";

const input: any = {
  books: [{ id: "a", title: "Bowl", currency: "CA$", maxPrint: 10, productionCost: 50, profitTiers: [{ revenueUpTo: null, artistPct: 50 }] }],
  states: { a: { hist: [
    { id: 1, date: "2026-03-01", qty: 2, price: 20, chan: "Website", shippingPaid: 6 }, { id: 2, date: "2026-04-01", qty: 2, price: 20, chan: "Book Fair" },
    { id: 3, date: "2026-04-02", qty: 9, price: 20, chan: "Website", voided: true },
  ] } },
  taxCenter: { businessExpenses: [{ id: 1, date: "2026-03-05", amount: 4, baseAmount: 4, cat: "Software" }, ...cardFeeRows([{ paymentStatus: "paid", createdAt: "2026-03-02T15:00:00Z", fee: 200, expectedCurrency: "CAD" }]).map((r) => ({ ...r, baseAmount: r.amount }))] },
  fxRateCache: {},
};

describe("the Overview's figures", () => {
  const f = yearFigures(input, "2026");
  it("steps from what was sold to what is yours, each block hanging from the last", () => {
    const steps = profitSteps(f, 50);
    expect(f.revenue).toBe(86);
    expect(steps.map((s) => s.key)).toEqual(["sold", "shares", "making", "running", "fees", "profit", "tax", "yours"]);
    const sum = steps.slice(0, 5).reduce((t, s) => t + s.value, 0);
    expect(sum).toBeCloseTo(f.profit, 6);
    expect(steps[7].value).toBeCloseTo(f.profit / 2, 1);
  });
  it("stops at Profit with no share picked, and never keeps tax back from a loss", () => {
    expect(profitSteps(f, null).at(-1)!.key).toBe("profit");
    const loss = { ...f, opex: 500, profit: f.profit - 494 };
    expect(profitSteps(loss, 22).at(-1)).toMatchObject({ key: "profit", label: "Loss" });
  });
  it("shares profit out by channel, card fees on the website only, adding up to profit before running costs", () => {
    const ways = channelProfit(input, "2026", f);
    expect(ways.map((c) => [c.name, c.sold])).toEqual([["Website", 46], ["Fairs and markets", 40]]);
    expect(ways.reduce((t, c) => t + c.kept, 0)).toBeCloseTo(f.profit + 4, 1);
  });
  it("keeps the tax pot by year, and picks nothing for the owner", () => {
    expect(taxPotOf(null, "2026")).toEqual({ percent: null, aside: 0 });
    const tc = withTaxAside(withTaxPercent({ drives: [] }, 22), "2026", 300);
    expect(taxPotOf(tc, "2026")).toEqual({ percent: 22, aside: 300 });
    expect(taxPotOf(tc, "2025").aside).toBe(0);
    expect(tc.drives).toEqual([]);
  });
  it("says what each month still needs", () => {
    const rows = [{ date: "2026-03-05", isIncome: false, cat: "", baseAmount: 4 }, { date: "2026-04-05", isIncome: true, baseAmount: 9 }, { date: "2026-04-06", isIncome: true, baseAmount: 9, voided: true }];
    const m = monthViews(monthFlow(rows, "2026"), rows, ["2026-03-05"], "2026-05-10");
    expect(m.slice(1, 6).map((x) => x.state)).toEqual(["ready", "todo", "ready", "running", "ahead"]);
    expect(m[2]).toMatchObject({ out: 4, noCategory: 1, noReceipt: 1 });
    expect(m[3]).toMatchObject({ in: 9, lines: 1 });
  });
  it("folds what waits into jobs, what is owed first", () => {
    const need = (id: string, kind: any, amount: number, ref: any = {}) => ({ id, kind, title: id, detail: "x", amount, currency: "CAD", ref });
    const jobs = nextJobs([need("r1", "receipt", -5), need("r2", "receipt", -7), need("Clay Co", "bill", -640, { late: true })], [{ name: "Ada", owed: 12, currency: "CAD" }]);
    expect(jobs.map((j) => j.title)).toEqual(["Pay Clay Co", "Pay Ada", "Find 2 receipts"]);
    expect(jobs[2].detail).toMatch(/^Worth .*12/);
    const one = (detail: string) => nextJobs([{ ...need("t", "tax", -9, { salesTax: true }), detail }])[0].detail;
    expect(one("Filed · not paid yet")).toMatch(/9.*, filed, not paid yet$/);
    expect(one("HST · CA$4 more")).toMatch(/, HST, CA\$4 more$/);
  });
});

it("shows money held by an author when settled, without a phantom payout in the later month", () => {
  const months = monthFlow([
    { date: "2026-01-30", isIncome: true, sourceType: "sale", baseAmount: 100, settlementAdjustment: -100 },
    { date: "2026-02-05", isIncome: false, sourceType: "artistPayout", baseAmount: 30, settlementAdjustment: 100 },
  ], "2026");
  expect(months.slice(0, 2)).toEqual([{ key: "2026-01", in: 0, out: 0 }, { key: "2026-02", in: 70, out: 0 }]);
});

it("matches each channel to its own costs even when a test title was removed from annual figures", () => {
  const mixed = { ...input, books: [{ id: "demo", isTest: true }, ...input.books],
    states: { ...input.states, demo: { hist: [{ date: "2026-04-01", qty: 3, price: 55, chan: "Website" }] } } };
  expect(channelProfit(mixed, "2026", yearFigures(mixed, "2026"))).toEqual(channelProfit(input, "2026", yearFigures(input, "2026")));
});
