import { describe, expect, it } from "vitest";
import {
  permitWatch, quickMethodOver, returnPeriods, returnText, returnsCsv, salesTaxReturns, smallSupplierWatch, splitRateLine, stateOfLine,
  taxPaidOnCosts, withCorrected, withFiled, withPayment, withUnfiled,
} from "./salesTaxReturns";
import type { SalesTaxSetup } from "../../../shared/salesTaxSetup";

const NOW = Date.parse("2026-12-05T15:00:00Z");
const order = (id: string, at: string, sub: number, taxLines: { name: string; cents: number }[], extra: Record<string, unknown> = {}) => ({
  id, createdAt: at, paidAt: at, paymentStatus: "paid", subtotal: sub, discount: 0, shipping: 0,
  tax: taxLines.reduce((s, l) => s + l.cents, 0) / 100, taxLines, total: sub, fee: 0, payoutId: "po", ...extra,
});
const ca = (over: Partial<SalesTaxSetup> = {}): SalesTaxSetup => ({ country: "CA", registered: true, method: "regular", frequency: "quarterly", ...over });
const base = { home: "ON", services: false, ledgerRows: [], states: {}, currency: "CAD", now: NOW };
const money = (c: number) => `$${(c / 100).toFixed(2)}`;

describe("filing periods", () => {
  it("lines quarters, months and years up with the owner's start month, newest first, with CRA and state due dates", () => {
    const q = returnPeriods("quarterly", undefined, NOW, 3);
    expect(q.map((p) => [p.start, p.end, p.due, p.open])).toEqual([
      ["2026-10-01", "2026-12-31", "2027-01-31", true], ["2026-07-01", "2026-09-30", "2026-10-31", false], ["2026-04-01", "2026-06-30", "2026-07-31", false],
    ]);
    expect(returnPeriods("quarterly", "2025-02-01", NOW, 1)[0]).toMatchObject({ start: "2026-11-01", end: "2027-01-31", label: "Nov to Jan 2027" });
    expect(returnPeriods("monthly", undefined, NOW, 2).map((p) => p.label)).toEqual(["Dec 2026", "Nov 2026"]);
    expect(returnPeriods("yearly", undefined, NOW, 2)[1]).toMatchObject({ label: "2025", due: "2026-03-31" });
    expect(returnPeriods("quarterly", undefined, NOW, 2, true)[1].due).toBe("2026-10-20");
  });
});

describe("whose tax is it", () => {
  it("splits a rate line between the CRA and a province, and finds a US state", () => {
    expect(splitRateLine("HST ON")).toEqual({ cra: 1, rate: 13 });
    expect(splitRateLine("GST + QST")).toMatchObject({ province: "QC", rate: 14.975 });
    expect(splitRateLine("GST + QST").cra).toBeCloseTo(5 / 14.975);
    expect(splitRateLine("PST BC")).toMatchObject({ cra: 0, province: "BC" });
    expect(stateOfLine("Sales tax Texas")).toBe("TX");
    expect(stateOfLine("HST ON")).toBe("");
  });
});

describe("the CRA return", () => {
  const orders = [order("a", "2026-08-02T15:00:00Z", 100, [{ name: "HST ON", cents: 1300 }]), order("b", "2026-08-09T15:00:00Z", 200, [{ name: "GST", cents: 1000 }])];
  const taxCenter = { businessExpenses: [{ id: 1, date: "2026-08-03", amount: 113, taxPaid: 13, fxRate: 1 }, { id: 2, date: "2026-12-01", amount: 50, taxPaid: 5 }] };

  it("Regular method: sales, tax charged, tax paid on costs and what's owed, with CRA line numbers", () => {
    const all = salesTaxReturns({ ...base, setup: ca(), orders, taxCenter });
    const q3 = all.find((r) => r.period.start === "2026-07-01")!;
    expect(q3.office.name).toBe("Canada Revenue Agency");
    expect(q3.lines.map((l) => [l.line, l.cents])).toEqual([["101", 30000], ["103", 2300], ["106", 1300], ["109", 1000]]);
    expect(q3.state).toBe("overdue");
    expect(returnText(q3, true, money)).toContain("Line 109  GST/HST to pay: $10.00");
    expect(returnText(q3, false, money)).not.toContain("Line");
    const csv = returnsCsv([q3]).split("\n");
    expect(csv[0]).toMatch(/^Tax office,Tax,Period/);
    expect(csv).toHaveLength(1 + q3.lines.length);
    expect(csv.find((l) => l.includes(",109,"))).toMatch(/Canada Revenue Agency,.*,Late,109,GST\/HST to pay,10\.00,,,0\.00,$/);
    expect(taxPaidOnCosts(taxCenter, "2026-10-01", "2026-12-31")).toBe(500);
    // The quarter still running: no sales, tax paid on costs, a refund so far.
    expect(all[0]).toMatchObject({ state: "upcoming", netCents: -500 });
  });

  it("Quick Method: the remittance rate on sales with tax in, the 0% credit and the 1% credit", () => {
    const [q] = salesTaxReturns({ ...base, setup: ca({ method: "quick" }), orders, taxCenter }).filter((r) => r.period.start === "2026-07-01");
    const line = (id: string) => q.lines.find((l) => l.id === id)?.cents;
    expect(line("sales")).toBe(11300 + 21000);
    expect(line("collected")).toBe(Math.round(11300 * 0.044)); // HST 13% sale, Ontario goods rate 4.4%; GST sale 0%
    expect(line("itc")).toBe(Math.round(21000 * 0.028)); // the 0% rate credit, 2.8%
    expect(line("credit")).toBe(Math.round(32300 / 100)); // 1% on the first $30,000
    expect(q.netCents).toBe(497 - 588 - 323);
    expect(quickMethodOver(400_000_01)).toBe(true);
  });

  it("files, pays in parts, and carries a change found after filing into the next return", () => {
    const input = { ...base, setup: ca(), orders, taxCenter: taxCenter as Record<string, any> };
    const q3 = salesTaxReturns(input).find((r) => r.period.start === "2026-07-01")!;
    let tc = withFiled(input.taxCenter, q3, " RT0001 ", "2026-10-20T12:00:00Z");
    tc = withPayment(tc, q3.key, 400, "2026-10-21T12:00:00Z");
    let again = salesTaxReturns({ ...input, taxCenter: tc }).find((r) => r.key === q3.key)!;
    expect(again).toMatchObject({ state: "filed", paidCents: 400, changedCents: 0, saved: { confirmation: "RT0001" } });
    tc = withPayment(tc, q3.key, 600, "2026-10-22T12:00:00Z");
    expect(salesTaxReturns({ ...input, taxCenter: tc }).find((r) => r.key === q3.key)!.state).toBe("paid");

    // A sale from August turns up after filing: Q3 shows the change, Q4 takes it in on line 104.
    const late = [...orders, order("c", "2026-08-20T15:00:00Z", 100, [{ name: "HST ON", cents: 1300 }])];
    const after = salesTaxReturns({ ...input, orders: late, taxCenter: tc });
    expect(after.find((r) => r.key === q3.key)!.changedCents).toBe(1300);
    const q4 = after.find((r) => r.period.start === "2026-10-01")!;
    expect(q4.lines.find((l) => l.id === "add")).toMatchObject({ line: "104", cents: 1300 });
    // Once Q4 is filed with it, nothing is carried twice.
    tc = withFiled(tc, q4, "", "2027-01-20T12:00:00Z");
    expect(Object.keys((tc.salesTaxReturns as any)[q4.key].carried)).toEqual([q3.key]);
    expect(withUnfiled(tc, q4.key).salesTaxReturns[q4.key]).toEqual({});
  });

  it("gives Quebec its own QST return beside the CRA's", () => {
    const qc = [order("q", "2026-08-02T15:00:00Z", 100, [{ name: "GST + QST", cents: 1498 }])];
    const all = salesTaxReturns({ ...base, home: "QC", setup: ca({ provinces: ["QC"] }), orders: qc, taxCenter: null }).filter((r) => r.period.start === "2026-07-01");
    expect(all.map((r) => [r.office.name, r.netCents])).toEqual([["Canada Revenue Agency", 500], ["Revenu Québec", 998]]);
  });
});

describe("the American side", () => {
  it("makes one return per permit state from that state's tax, with a correction instead of a carry", () => {
    const setup: SalesTaxSetup = { country: "US", registered: true, homeState: "TX", permits: [{ code: "TX", frequency: "monthly" }, { code: "CA" }] };
    const orders = [order("t", "2026-11-03T15:00:00Z", 100, [{ name: "Sales tax Texas", cents: 625 }]), order("c", "2026-11-04T15:00:00Z", 100, [{ name: "Sales tax California", cents: 725 }])];
    const all = salesTaxReturns({ ...base, home: "", currency: "USD", setup, orders, taxCenter: null });
    const tx = all.find((r) => r.office.id === "us-TX" && r.period.start === "2026-11-01")!;
    expect(tx).toMatchObject({ netCents: 625, salesCents: 10000, state: "due" });
    expect(tx.period.due).toBe("2026-12-20");
    const caQ = all.find((r) => r.office.id === "us-CA" && r.period.start === "2026-10-01")!;
    expect(caQ).toMatchObject({ netCents: 725, state: "upcoming" });
    const filed = withFiled(null, tx, "", "2026-12-10T12:00:00Z");
    const changed = salesTaxReturns({ ...base, home: "", currency: "USD", setup, orders: [...orders, order("t2", "2026-11-05T15:00:00Z", 100, [{ name: "Sales tax Texas", cents: 625 }])], taxCenter: filed })
      .find((r) => r.key === tx.key)!;
    expect(changed.changedCents).toBe(625);
    expect(withCorrected(filed, changed, "2026-12-12T12:00:00Z").salesTaxReturns[tx.key]).toMatchObject({ netCents: 1250, correctedAt: "2026-12-12T12:00:00Z" });
  });

  it("watches the states without a permit as sales near their limit", () => {
    const sale = (state: string, sub: number, at = "2026-06-01T12:00:00Z") => ({ paymentStatus: "paid", paidAt: at, subtotal: sub, discount: 0, customer: { address: { country: "US", state } } });
    const orders = [sale("WA", 80_000), sale("Washington", 5_000), sale("TX", 400_000), sale("OR", 200_000), sale("NY", 200_000), sale("FL", 120_000, "2025-05-01T12:00:00Z"), { ...sale("GA", 999_999), isTest: true }];
    const lines = permitWatch(orders, { country: "US", registered: true, permits: [{ code: "NY" }] }, NOW, (code) => code === "OR");
    expect(lines.map((l) => [l.code, l.over])).toEqual([["FL", true], ["WA", false], ["TX", false]]);
  });

  it("watches $30,000 for a Canadian shop that isn't registered", () => {
    expect(smallSupplierWatch([5_000_00, 6_000_00, 7_000_00, 8_000_00])).toMatchObject({ over: false, near: true, cents: 26_000_00 });
    expect(smallSupplierWatch([0, 0, 0, 31_000_00])).toMatchObject({ over: true, oneQuarterOver: true });
  });
});
