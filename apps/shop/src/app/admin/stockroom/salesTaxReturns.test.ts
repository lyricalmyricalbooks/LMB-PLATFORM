import { describe, expect, it } from "vitest";
import {
  nexusAmount, permitWatch, quickMethodOver, returnPeriods, returnText, returnsCsv, salesTaxReturns, smallSupplierWatch, splitRateLine, stateOfLine,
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
    // December 20 is a Sunday.
    expect(tx.period).toMatchObject({ named: "2026-12-20", due: "2026-12-21" });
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

  it("counts orders too in the states that have an order limit", () => {
    const sale = (state: string, sub: number) => ({ paymentStatus: "paid", paidAt: "2026-06-01T12:00:00Z", subtotal: sub, discount: 0, customer: { address: { country: "US", state } } });
    const ga = Array.from({ length: 210 }, () => sale("GA", 100));
    const ny = Array.from({ length: 150 }, () => sale("NY", 100));
    const lines = permitWatch([...ga, ...ny], { country: "US", registered: true, permits: [] }, NOW, () => false);
    expect(lines.find((l) => l.code === "GA")).toMatchObject({ over: true, orders: 210, orderLimit: 200 });
    expect(lines.find((l) => l.code === "NY")).toBeUndefined();
    const m = (c: number) => `$${c / 100}`;
    expect(nexusAmount(lines.find((l) => l.code === "GA")!, m)).toBe("210 of 200 orders");
    expect(nexusAmount({ code: "NY", name: "New York", cents: 450_000_00, limit: 500_000_00, over: false, permit: false, orders: 120, orderLimit: 101, both: true }, m)).toBe("$450000 of $500000 and 120 of 101 orders");
  });

  it("watches $30,000 for a Canadian shop that isn't registered", () => {
    expect(smallSupplierWatch([5_000_00, 6_000_00, 7_000_00, 8_000_00])).toMatchObject({ over: false, near: true, cents: 26_000_00 });
    expect(smallSupplierWatch([0, 0, 0, 31_000_00])).toMatchObject({ over: true, oneQuarterOver: true });
  });
});

describe("instalments, refunds and the Quick Method's big purchases", () => {
  it("a yearly filer who owed $3,000 or more last year pays a quarter of it each quarter", async () => {
    const { instalmentsFor } = await import("./salesTaxReturns");
    const year = { id: "y", label: "2026", start: "2026-01-01", end: "2026-12-31", due: "2027-03-31", open: true };
    expect(instalmentsFor(year, 480000)).toEqual([
      { due: "2026-04-30", cents: 120000 }, { due: "2026-07-31", cents: 120000 }, { due: "2026-11-02", cents: 120000 }, { due: "2027-02-01", cents: 120000 },
    ]);
    expect(instalmentsFor(year, 299999)).toEqual([]);
    const orders = [order("a", "2025-06-02T15:00:00Z", 40000, [{ name: "HST ON", cents: 520000 }])];
    const now = salesTaxReturns({ ...base, setup: ca({ frequency: "yearly" }), orders, taxCenter: null }).find((r) => r.period.open)!;
    expect(now.instalments?.map((i) => i.cents)).toEqual([130000, 130000, 130000, 130000]);
  });

  it("a refund owed is settled once it comes back", () => {
    const tc = { salesTaxReturns: { "ca-cra:2026-07-01~2026-09-30": { filedAt: "2026-10-20", netCents: -1300 } }, businessExpenses: [{ id: 1, date: "2026-08-03", amount: 113, taxPaid: 13 }] };
    const q3 = () => salesTaxReturns({ ...base, setup: ca(), orders: [], taxCenter: tc }).find((r) => r.period.start === "2026-07-01")!;
    expect(q3().state).toBe("refund");
    Object.assign(tc, withPayment(tc, "ca-cra:2026-07-01~2026-09-30", -1300, "2026-11-02"));
    expect(q3().state).toBe("paid");
  });

  it("under the Quick Method only the tax on big purchases comes back", () => {
    const orders = [order("a", "2026-08-02T15:00:00Z", 1000, [{ name: "HST ON", cents: 13000 }])];
    const taxCenter = { businessExpenses: [{ id: 1, date: "2026-08-03", amount: 113, taxPaid: 13 }, { id: 2, date: "2026-08-04", amount: 1130, taxPaid: 130, capital: true }] };
    const q3 = salesTaxReturns({ ...base, setup: ca({ method: "quick" }), orders, taxCenter }).find((r) => r.period.start === "2026-07-01")!;
    expect(q3.lines.find((l) => l.id === "itc")).toMatchObject({ line: "106", cents: 13000, label: "GST/HST you paid on big purchases" });
    expect(taxPaidOnCosts(taxCenter, "2026-07-01", "2026-09-30", true)).toBe(13000);
    expect(taxPaidOnCosts(taxCenter, "2026-07-01", "2026-09-30")).toBe(14300);
  });
});

describe("costs missing their tax", () => {
  it("counts taxed kinds of cost over $5 in the home currency with no tax entered", async () => {
    const { costsMissingTax } = await import("./salesTaxReturns");
    const taxCenter = { settings: { baseCurrency: "CAD" }, businessExpenses: [
      { id: 1, date: "2026-08-03", amount: 113, taxPaid: 13, cat: "Office Supplies" },
      { id: 2, date: "2026-08-04", amount: 80, cat: "Printing & Production" },
      { id: 3, date: "2026-08-05", amount: 30, cat: "Sales Processing Fees" },
      { id: 4, date: "2026-08-06", amount: 4, cat: "Office Supplies" },
      { id: 5, date: "2026-08-07", amount: 50, currency: "USD", cat: "Software & Subscriptions" },
      { id: 6, date: "2026-10-01", amount: 50, cat: "Travel" },
    ] };
    expect(costsMissingTax(taxCenter, "2026-07-01", "2026-09-30")).toEqual({ count: 1, ids: ["2"] });
  });
});

describe("sales tax in Needs you", () => {
  it("lists returns due, filed but unpaid, and states past their limit", async () => {
    const { salesTaxNeeds } = await import("./salesTaxReturns");
    const ret = (key: string, state: string, net: number, paid = 0) => ({ key, state, netCents: net, paidCents: paid, office: { id: "us-WA", name: "Washington", tax: "Sales tax" },
      period: { id: key, label: "Nov 2026", start: "2026-11-01", end: "2026-11-30", due: "2026-12-25", open: false } }) as any;
    const m = (c: number) => `$${(c / 100).toFixed(2)}`;
    const rows = salesTaxNeeds([ret("a", "due", 1250), ret("b", "filed", 1000, 400), ret("c", "paid", 900, 900), ret("d", "upcoming", 500)],
      [{ code: "GA", name: "Georgia", cents: 2_100_000, limit: 10_000_000, over: true, permit: false, orders: 210, orderLimit: 200 }, { code: "OH", name: "Ohio", cents: 8_000_000, limit: 10_000_000, over: false, permit: false, orders: 10, orderLimit: 200 }], m);
    expect(rows.map((r) => [r.id, r.amount])).toEqual([["return:us-WA", -12.5], ["return:b", -6], ["permit:GA", null]]);
    expect(rows[0]).toMatchObject({ title: "Washington sales tax return, Nov 2026", detail: "Due Dec 25" });
    expect(rows[2].detail).toBe("210 of 200 orders shipped there in a year");
    // A cost typed in after a return was sent changes today's figure, never what is left to pay on the one that was sent.
    const sent = salesTaxNeeds([{ ...ret("b", "filed", 28, 25), saved: { filedAt: "2026-10-31", netCents: 1125 } }], [], m);
    expect(sent).toEqual([{ id: "return:b", title: "Pay the Washington return, Nov 2026", detail: "Filed · not paid yet", amount: -11 }]);
    const late = salesTaxNeeds([ret("x", "overdue", 100), { ...ret("y", "overdue", 200), period: { label: "Oct 2026", due: "2026-11-20" } }, ret("z", "due", 0)], [], m);
    expect(late).toEqual([{ id: "return:us-WA", title: "Washington: 3 sales tax returns to file", detail: "2 late · the oldest was due Nov 20", amount: -3 }]);
  });
});
