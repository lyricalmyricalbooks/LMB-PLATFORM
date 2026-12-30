import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { officeName, stateOfLine, taxedMoney } from "./taxOffices";
import { salesTaxReturns, withFiled } from "./salesTaxReturns";
import { membershipSales, serviceLedgerRows, serviceYear, waySales } from "./serviceSales";
import { mileageYear, tripDrives } from "./mileage";
import { taxPeriodModel } from "./taxPeriods";
import { taxCenterModel } from "./moneyReports";

const NOW = Date.parse("2026-12-05T15:00:00Z");
const base = { home: "ON", services: false, ledgerRows: [] as any[], states: {}, taxCenter: null, currency: "CAD", now: NOW };
const ca = (extra: object = {}): any => ({ country: "CA", registered: true, method: "regular", frequency: "quarterly", ...extra });
const order = (id: string, subtotal: number, shipping: number, taxLines: { name: string; cents: number }[], extra: object = {}): any => {
  const tax = taxLines.reduce((n, l) => n + l.cents, 0) / 100;
  return { id, createdAt: "2026-08-02T15:00:00Z", paidAt: "2026-08-02T15:00:00Z", paymentStatus: "paid", subtotal, discount: 0, shipping, tax, taxLines, total: subtotal + shipping + tax, ...extra };
};
const q3 = (input: any, office = "ca-cra") => salesTaxReturns(input).find((r) => r.office.id === office && r.period.start === "2026-07-01")!;
const lines = (r: any) => Object.fromEntries(r.lines.map((l: any) => [l.line || l.id, l.cents]));

describe("what each tax was charged on", () => {
  it("shares a mixed sale exactly, and leaves out what carried no tax", () => {
    expect(taxedMoney([{ name: "GST", cents: 50 }, { name: "HST ON", cents: 195 }], 2503)).toEqual([{ name: "GST", taxCents: 50, baseCents: 1001 }, { name: "HST ON", taxCents: 195, baseCents: 1502 }]);
    expect(taxedMoney([{ name: "HST ON", cents: 1300 }], 25000)[0].baseCents).toBe(10000);
    // GST and PST on the same goods: each was charged on all of them.
    expect(taxedMoney([{ name: "GST", cents: 500 }, { name: "PST BC", cents: 700 }], 10000).map((r) => r.baseCents)).toEqual([10000, 10000]);
    // A name with no rate to go by keeps the whole sale.
    expect(taxedMoney([{ name: "House tax", cents: 90 }], 1000)[0].baseCents).toBe(1000);
  });

  it("finds the office of a rate the owner named in their own words", () => {
    expect(officeName({ name: "BC PST", rate: 7, place: "British Columbia" })).toBe("PST BC");
    expect(officeName({ name: "Ontario HST", rate: 13, place: "ON" })).toBe("HST ON");
    expect(officeName({ name: "Texas", rate: 6.25, place: "TX" })).toBe("Sales tax Texas");
    expect(officeName({ name: "Federal", rate: 5, place: "Canada" })).toBe("GST");
    expect(officeName({ name: "BC PST" })).toBe("BC PST");
    expect(stateOfLine("Sales tax TX")).toBe("TX");
    const why = [{ name: "BC PST", rate: 7, place: "British Columbia", cents: 700 }];
    const input = { ...base, home: "BC", setup: ca({ provinces: ["BC"] }), orders: [order("a", 100, 0, [{ name: "BC PST", cents: 700 }], { taxWhy: why })] };
    expect(q3(input).netCents).toBe(0);
    expect(q3(input, "ca-BC").netCents).toBe(700);
  });
});

describe("the return", () => {
  it("counts the delivery customers paid for, and gives it back with a refund", () => {
    const sold = order("a", 100, 15, [{ name: "HST ON", cents: 1495 }]);
    expect(lines(q3({ ...base, setup: ca(), orders: [sold] }))).toMatchObject({ 101: 11500, 103: 1495, 109: 1495 });
    expect(lines(q3({ ...base, setup: ca({ method: "quick" }), orders: [sold] }))).toMatchObject({ 101: 12995, 103: 572, 107: 130, 109: 442 });
    const back = { ...sold, paymentStatus: "refunded", refund: { amount: sold.total, currency: "CAD", createdAt: "2026-08-20T15:00:00Z" } };
    expect(lines(q3({ ...base, setup: ca(), orders: [back] }))).toMatchObject({ 101: 0, 103: 0, 109: 0 });
  });

  it("a basket at two rates comes to what two orders would", () => {
    const setup = ca({ method: "quick" });
    const one = q3({ ...base, setup, orders: [order("m", 200, 0, [{ name: "GST", cents: 500 }, { name: "HST ON", cents: 1300 }])] });
    const two = q3({ ...base, setup, orders: [order("x", 100, 0, [{ name: "GST", cents: 500 }]), order("y", 100, 0, [{ name: "HST ON", cents: 1300 }])] });
    expect(one.lines).toEqual(two.lines);
  });

  it("carries a second late change once, and never into two open returns", () => {
    const setup = ca({ periodStart: "2026-01-01" });
    const run = (tc: any) => salesTaxReturns({ ...base, setup, orders: [], taxCenter: tc });
    const at = (rs: any[], start: string) => rs.find((r) => r.period.start === start)!;
    const late = (id: number, taxPaid: number) => ({ id, date: "2026-03-01", amount: 226, taxPaid });
    let tc: any = withFiled({ businessExpenses: [] }, at(run({ businessExpenses: [] }), "2026-01-01"), "", "2026-04-20T12:00:00Z");
    tc = { ...tc, businessExpenses: [late(1, 13)] };
    expect([at(run(tc), "2026-04-01").netCents, at(run(tc), "2026-07-01").netCents]).toEqual([-1300, 0]);
    tc = withFiled(tc, at(run(tc), "2026-04-01"), "", "2026-07-20T12:00:00Z");
    tc = { ...tc, businessExpenses: [late(1, 13), late(2, 26)] };
    expect([at(run(tc), "2026-07-01").netCents, at(run(tc), "2026-10-01").netCents]).toEqual([-2600, 0]);
    // The receipts turn out to be wrong: what was carried comes back.
    tc = { ...tc, businessExpenses: [] };
    expect(at(run(tc), "2026-07-01").netCents).toBe(1300);
  });
});

describe("memberships, tickets and rentals", () => {
  const taxLines = [{ name: "HST ON", cents: 195 }], paidAt = "2026-08-18T13:01:00Z";
  it("keep their tax out of income and put it on the return", () => {
    const sales = [
      ...membershipSales([{ id: "in_1", plan: "Friends", amountMinor: 1695, currency: "CAD", paidAt, taxMinor: 195, taxLines }], "UTC", "2026-12-05", "CAD"),
      ...waySales("ticket", [{ id: "t1", name: "Launch night", chargedMinor: 3390, refundedMinor: 1695, taxMinor: 390, taxLines: [{ name: "HST ON", cents: 390 }], currency: "CAD", paidAt }, { id: "t2", chargedMinor: 500, paidAt, test: true }], "UTC", "2026-12-05", "CAD"),
      ...waySales("rental", [{ id: "r1", name: "Camera kit", chargedMinor: 2000, currency: "CAD", paidAt }, { id: "r2", chargedMinor: 900, refundedMinor: 900, paidAt }], "UTC", "2026-12-05", "CAD"),
    ];
    const ledgerRows = serviceLedgerRows(sales, "2026", "CAD");
    expect(ledgerRows.map((r) => [r.sourceType, r.baseAmount, r.taxAmount])).toEqual([["membership", 15, 1.95], ["ticket", 30, 3.9], ["ticket", -15, -1.95], ["rental", 20, 0], ["rental", 9, 0], ["rental", -9, 0]]);
    expect(serviceYear(sales, "2026", "CAD").memberships).toBe(15);
    const m = taxPeriodModel({ orders: [], ledgerRows, states: {}, currency: "CAD", period: { id: "x", label: "", start: "2026-07-01", end: "2026-09-30", open: false, quarter: true } });
    expect(m).toMatchObject({ salesCents: 5000, taxCents: 390, salesCount: 4 });
    expect(m.channels.map((c) => c.name)).toEqual(["Website", "Memberships", "Event tickets", "Rentals"]);
    expect(m.checks.some((c) => c.id === "memberships")).toBe(false);
    expect(lines(q3({ ...base, setup: ca(), orders: [], ledgerRows }))).toMatchObject({ 101: 5000, 103: 390 });
  });
  it("a refund counts in the period the money went back, and gives back exactly the tax charged", () => {
    const lines3 = [{ name: "GST", cents: 50 }, { name: "PST", cents: 71 }];
    const sales = waySales("ticket", [{ id: "t1", name: "Launch night", chargedMinor: 1121, refundedMinor: 1121, taxMinor: 121, taxLines: lines3, currency: "CAD", paidAt,
      refunds: [{ at: "2026-10-02T13:00:00Z", amountMinor: 374 }, { at: "2026-10-03T13:00:00Z", amountMinor: 747 }] }], "UTC", "2026-12-05", "CAD");
    const ledgerRows = serviceLedgerRows(sales, "2026", "CAD");
    const model = (start: string, end: string) => taxPeriodModel({ orders: [], ledgerRows, states: {}, currency: "CAD", period: { id: "x", label: "", start, end, open: false, quarter: true } });
    const paid = model("2026-07-01", "2026-09-30"), back = model("2026-10-01", "2026-12-31");
    expect(paid).toMatchObject({ salesCents: 1000, taxCents: 121, salesCount: 1 });
    expect(back).toMatchObject({ salesCents: -1000, taxCents: -121, salesCount: 0 });
    const both = (m: typeof paid) => Object.fromEntries(m.taxed.map((t) => [t.name, [t.taxCents, t.baseCents]]));
    expect(both(paid)).toEqual({ GST: [50, 1000], PST: [71, 1000] });
    // What a part refund was taxed on is read back from its whole cents of tax, so it can sit a few cents under, as on website orders.
    expect(both(back)).toEqual({ GST: [-50, expect.closeTo(-1000, -2)], PST: [-71, -1000] });
    // The Tax centre counts one sale, not three.
    expect(taxCenterModel({ books: {}, states: {}, taxCenter: {}, fxRateCache: {}, serviceSales: sales }, "2026", new Date("2026-12-05T12:00:00")).summary).toMatchObject({ txnCount: 1, sales: 0 });
    // A refund still to come, or one with no day kept, never changes the total owed.
    expect(waySales("ticket", [{ id: "t2", chargedMinor: 1000, refundedMinor: 400, paidAt }], "UTC", "2026-12-05", "CAD").map((s) => [s.date, s.keptMinor])).toEqual([["2026-08-18", 1000], ["2026-08-18", -400]]);
  });
});

it("the drive log adds up to the year's claim to the cent", () => {
  const drives = [1, 2, 3].map((i) => ({ id: `${i}`, date: `2026-03-0${i}`, from: "A", to: "B", distance: 100, unit: "km", roundTrip: false, trip: "Fair" }));
  const tc = { mileage: { unit: "km", method: "share" }, carYears: { 2026: { total: 300, unit: "km", costs: 100 } }, drives };
  expect(mileageYear(tc, "2026").deduction).toBe(100);
  expect(tripDrives(tc, "Fair").deduction).toBe(100);
});

// Half cents and refunds round the same way everywhere: roundCents (@stockroom/money.js) and toCents (@stockroom/cents.js).
it("no money page keeps its own way to round cents", () => {
  const own = readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."))
    .filter((f) => /const \w+ = \((\w+)(: number)?\) => Math\.round\(\1 \* 100\)( \/ 100)?;/.test(readFileSync(join(__dirname, f), "utf8")));
  expect(own).toEqual([]);
});
