// What a registered shop owes in sales tax on a day, and how that reads on the balance sheet, the 90 days and the tax pack.
import { describe, expect, it } from "vitest";
import { leftOn, savedAsOf, shopSalesTax, taxPosition, type ShopSalesTax } from "./salesTaxOwed";
import { balanceSheet, cashForecast, taxPackFiles } from "./moneyStatements";
import { sourcesOf } from "./moneyReports";
import { salesTaxReturns } from "./salesTaxReturns";
import type { StockroomRecords } from "./stockroomData";

const order = (id: string, at: string, sub: number, cents: number) => ({ id, createdAt: at, paidAt: at, paymentStatus: "paid", subtotal: sub, discount: 0, shipping: 0, tax: cents / 100, taxLines: [{ name: "HST ON", cents }], total: sub + cents / 100, fee: 0 });
const tax: ShopSalesTax = { setup: { country: "CA", registered: true, method: "regular", frequency: "quarterly" }, home: "ON", services: false };
const orders = [order("a", "2026-08-02T15:00:00Z", 100, 1300), order("b", "2026-11-02T15:00:00Z", 200, 2600)];
const costs = [{ id: 1, date: "2026-08-03", desc: "Clay", cat: "Supplies", amount: 33.9, taxPaid: 3.9, currency: "CAD" }];
const at = (asOf: string, taxCenter: Record<string, unknown> = { businessExpenses: costs }, over: Partial<ShopSalesTax["setup"]> = {}) =>
  taxPosition({ tax: { ...tax, setup: { ...tax.setup, ...over } }, orders, ledgerRows: [], states: {}, taxCenter, currency: "CAD", asOf });

describe("sales tax owed on a day", () => {
  it("is what was charged less the tax paid on costs", () => {
    // October 31 is a Saturday, so it is due on the Monday.
    expect(at("2026-09-30")).toMatchObject({ owedCents: 910, backCents: 0, heldCents: 1300, due: [{ day: "2026-11-02", cents: 910 }] });
  });

  it("counts nothing after the day", () => {
    expect(at("2026-10-15").owedCents).toBe(910);
    expect(at("2026-12-01").owedCents).toBe(910 + 2600);
  });

  it("reads a return sent or paid later as still owed on the day", () => {
    const key = salesTaxReturns({ ...tax, orders, ledgerRows: [], states: {}, taxCenter: null, currency: "CAD", now: Date.parse("2026-12-01T17:00:00Z") }).find((r) => r.period.start === "2026-07-01")!.key;
    const taxCenter = { businessExpenses: costs, salesTaxReturns: { [key]: { filedAt: "2026-10-20", netCents: 910, payments: [{ at: "2026-10-28", cents: 910 }] } } };
    expect(savedAsOf(taxCenter, "2026-10-10")[key]).toEqual({ payments: [], inPersonTax: null });
    expect(at("2026-10-10", taxCenter).owedCents).toBe(910);
    // Sent on the 20th, paid on the 28th: owed until the money left.
    expect(at("2026-10-24", taxCenter).owedCents).toBe(910);
    expect(at("2026-10-30", taxCenter)).toMatchObject({ owedCents: 0, heldCents: 1300 - 910 });
  });

  it("keeps a refund apart from what is still to send", () => {
    const p = at("2026-12-01", { businessExpenses: [...costs, { id: 2, date: "2026-11-05", desc: "Kiln", cat: "Equipment", amount: 1130, taxPaid: 130, currency: "CAD" }] });
    expect(p).toMatchObject({ owedCents: 910, backCents: 13000 - 2600 });
  });

  it("splits a yearly return into its parts, and what is over goes with the return", () => {
    const year = salesTaxReturns({ ...tax, setup: { ...tax.setup, frequency: "yearly" }, orders, ledgerRows: [], states: {}, taxCenter: { businessExpenses: costs }, currency: "CAD", now: Date.parse("2026-12-01T17:00:00Z") });
    const p = at("2026-12-01", { businessExpenses: costs }, { frequency: "yearly" });
    expect(p.due.reduce((n, d) => n + d.cents, 0)).toBe(p.owedCents);
    expect(p.owedCents).toBe(leftOn(year[0]));
  });

  it("says nothing until the shop collects", () => {
    expect(shopSalesTax({}, false)).toBeNull();
  });
});

describe("the statements of a registered shop", () => {
  const records = { books: [], states: {}, taxCenter: { settings: { baseCurrency: "CAD" }, businessExpenses: costs } } as unknown as StockroomRecords;
  const input = { records, sources: sourcesOf(records), orders, today: "2026-12-01", salesTax: tax };

  it("owes the return on the balance sheet, not every dollar charged", () => {
    const s = balanceSheet(input, "2026-12-01");
    expect(s.liabilities.find((l) => l.id === "tax")?.amount).toBe(35.1);
    // Money in and out and the tax pot agree: the shop is worth its sales less its costs without tax.
    expect(s.equity).toBeCloseTo(s.totalAssets - s.totalLiabilities);
    expect(s.assets.find((l) => l.id === "taxback")).toBeUndefined();
  });

  it("sends the late return first in the next 90 days", () => {
    const items = cashForecast(input).items.filter((i) => i.source === "tax");
    expect(items.map((i) => [i.amount, !!i.late])).toEqual([[9.1, true], [26, false]]);
  });

  it("puts every line of the year's returns in the tax pack", () => {
    const file = taxPackFiles({ ...input, year: "2026", pressName: "Fern & Kiln", yearReport: { text: "" }, taxSeason: { text: "" }, ledger: { text: "" } }).files.find((f) => f.path.startsWith("04"))!;
    expect(String(file.text)).toMatch(/Tax office,Tax,Period/);
    expect(String(file.text)).toContain("9.10");
  });
});
