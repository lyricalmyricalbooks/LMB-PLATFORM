// Tax on till and fair sales, counted on the sales tax return (1 January 2027).
import { describe, expect, it } from "vitest";
import { taxSeasonFile } from "@stockroom/tax-season.js";
import { inPersonTaxInUse, inPersonWords, itemTaxOf, withTaxInUse } from "./inPersonTax";
import { salesTaxReturns, withFiled, withUnfiled } from "./salesTaxReturns";
import { taxPosition } from "./salesTaxOwed";
import { taxPeriodModel } from "./taxPeriods";

const NOW = Date.parse("2026-12-05T15:00:00Z");
const ontario = (extra: object = {}, state = "Ontario"): any => ({ location: { country: "Canada", state }, taxes: {
  setup: { country: "CA", registered: true, method: "regular", frequency: "quarterly", ...extra },
  rates: [{ country: "Canada", region: "Ontario", rate: "13", bookName: "HST ON" }, { country: "Canada", region: "Ontario", rate: "5", bookName: "GST", kinds: ["group:books"] }, { country: "Canada", region: "Quebec", rate: "14.975", bookName: "GST + QST" }] } });
const items = itemTaxOf({ p1: { _: "mug" }, p2: { v1: "novel" }, p3: { _: "free" } }, [{ id: "p1", taxGroup: "none" }, { id: "p2", taxGroup: "books" }, { id: "p3", chargeTax: false }]);
const hist = { mug: { hist: [{ sheetsId: "a", chan: "Book Fair" }, { sheetsId: "s", chan: "Consignment" }] }, novel: { hist: [{ sheetsId: "b", chan: "In Person" }] }, free: { hist: [{ sheetsId: "c", chan: "Book Fair" }] }, loose: { hist: [{ sheetsId: "d", chan: "Book Fair" }] } } as any;
const row = (sourceId: string, saleKey: string, baseAmount: number, date = "2026-08-12", extra: object = {}) => ({ sourceType: "sale", sourceId, saleKey, date, baseAmount, origCurrency: "CAD", ...extra });
const input = (settings: any, ledgerRows: any[], taxCenter: any = null, over: object = {}): any => ({ setup: settings.taxes.setup, home: "ON", services: false, orders: [], ledgerRows, states: hist, taxCenter, currency: "CAD", now: NOW, inPerson: inPersonTaxInUse(settings, taxCenter, "CAD", items), ...over });
const q3 = (i: any, office = "ca-cra") => salesTaxReturns(i).find((r) => r.office.id === office && r.period.start === "2026-07-01")!;
const lines = (r: any) => Object.fromEntries(r.lines.map((l: any) => [l.line || l.id, l.cents]));
const period = { id: "q", label: "", start: "2026-07-01", end: "2026-09-30", open: false, quarter: false };

describe("the GST/HST return", () => {
  it("counts the tax inside till and fair prices, each item at its own rate", () => {
    const r = q3(input(ontario(), [row("mug", "a", 113), row("novel", "b", 21)]));
    // $113 with 13% in it is $100 and $13; a $21 book with 5% in it is $20 and $1.
    expect(lines(r)).toMatchObject({ 101: 12000, 103: 1400, 109: 1400 });
  });

  it("leaves out stockists' sales, products sold without tax and sales in another currency", () => {
    const rows = [row("mug", "s", 50), row("free", "c", 40), row("mug", "a", 30, "2026-08-13", { origCurrency: "USD" })];
    const i = input(ontario(), rows), r = q3(i);
    expect(lines(r)).toMatchObject({ 101: 12000, 103: 0 });
    const m = taxPeriodModel({ orders: [], ledgerRows: rows, states: hist, period, currency: "CAD", inPerson: i.inPerson });
    expect(m.checks.filter((c) => c.id.startsWith("in-person")).map((c) => c.text)).toEqual(["1 till or fair sale in another currency has no tax counted", "Stockist sales have no tax recorded"]);
    expect(m.rates.reduce((n, x) => n + x.netCents, 0)).toBe(m.salesCents);
    expect(m.rates.reduce((n, x) => n + x.orders, 0)).toBe(3);
  });

  it("counts an item nobody matched to a product at the full rate, and says so", () => {
    const i = input(ontario(), [row("loose", "d", 113)]);
    expect(lines(q3(i))).toMatchObject({ 103: 1300 });
    const m = taxPeriodModel({ orders: [], ledgerRows: i.ledgerRows, states: hist, period, currency: "CAD", inPerson: i.inPerson });
    expect(m.checks.find((c) => c.id === "in-person-match")).toMatchObject({ done: false });
    expect(m.checks.find((c) => c.id === "in-person-tax")!.text).toBe("1 till or fair sale counted with HST ON at 13%, GST at 5% on books, in the prices");
  });

  it("goes by the owner's own rate when they typed one, on top when they said so, and by none at 0", () => {
    const own = (rate: string, included: boolean) => ({ settings: { inPersonTax: { rate, included } } });
    expect(lines(q3(input(ontario(), [row("mug", "a", 100), row("novel", "b", 100)], own("13", false))))).toMatchObject({ 101: 20000, 103: 2600 });
    expect(lines(q3(input(ontario(), [row("mug", "a", 100)], own("0", true))))).toMatchObject({ 101: 10000, 103: 0 });
  });

  it("uses the Quick Method's rates on them, and Quebec's two offices", () => {
    expect(lines(q3(input(ontario({ method: "quick" }), [row("mug", "a", 113), row("novel", "b", 105)])))).toMatchObject({ 101: 21800, 103: Math.round(113 * 4.4) });
    const qc = ontario({ provinces: ["QC"] }, "Quebec");
    const i = input(qc, [row("loose", "d", 114.98)], null, { home: "QC" });
    expect([q3(i).netCents, q3(i, "ca-QC").netCents]).toEqual([500, 998]);
  });

  it("never changes a return that already went in, and never carries its tax into the next one", () => {
    const rows = [row("mug", "a", 113), row("mug", "a", 113, "2026-10-12")];
    const sentBefore = { salesTaxReturns: { "ca-cra:2026-07-01~2026-09-30": {} } } as any;
    const key = q3(input(ontario(), rows)).key;
    sentBefore.salesTaxReturns = { [key]: { filedAt: "2026-10-20T12:00:00Z", netCents: 0 } };
    const all = salesTaxReturns(input(ontario(), rows, sentBefore)), old = all.find((r) => r.key === key)!, next = all.find((r) => r.period.start === "2026-10-01")!;
    expect(old).toMatchObject({ netCents: 0, changedCents: 0, missedInPersonCents: 1300 });
    expect(next).toMatchObject({ netCents: 1300, carriedFrom: {} });
  });

  it("keeps the rate a return was sent with when the shop's rate changes later", () => {
    const rows = [row("mug", "a", 113)], r = q3(input(ontario(), rows));
    const sent = withFiled(null, r, "", "2026-10-20T12:00:00Z") as any;
    const later = ontario(); later.taxes.rates[0].rate = "15";
    expect(q3(input(later, rows, JSON.parse(JSON.stringify(sent))))).toMatchObject({ netCents: 1300, changedCents: 0 });
    expect(q3(input(later, rows, sent)).missedInPersonCents).toBeUndefined();
    // A sale added late still shows as a change, and taking the filing back counts it by today's rate.
    expect(q3(input(later, [...rows, row("mug", "a", 113)], sent)).changedCents).toBe(1300);
    expect(q3(input(later, rows, withUnfiled(sent, r.key))).netCents).toBe(Math.round(11300 - 11300 / 1.15));
  });

  it("owes the tax without counting the same money twice as cash", () => {
    const at = (included: boolean) => { const tc = { settings: { inPersonTax: { rate: "13", included } } }; const i = input(ontario(), [row("mug", "a", included ? 113 : 100)], tc);
      return taxPosition({ tax: { setup: i.setup, home: "ON", services: false, inPerson: i.inPerson }, orders: [], ledgerRows: i.ledgerRows, states: hist, taxCenter: tc, currency: "CAD", asOf: "2026-12-05" }); };
    expect(at(true)).toMatchObject({ owedCents: 1300, heldCents: 0 });
    expect(at(false)).toMatchObject({ owedCents: 1300, heldCents: 1300 });
  });
});

describe("the year file", () => {
  it("says the same as the return, day by day", () => {
    const settings = ontario(), sale = (chan: string, sheetsId: string, price: number) => ({ sheetsId, id: sheetsId, num: sheetsId, chan, qty: 1, price, date: "2026-08-12", cur: "CAD" });
    const books = [{ id: "mug", title: "Mug" }, { id: "novel", title: "Novel" }], states = { mug: { hist: [sale("Book Fair", "a", 19.99), sale("Book Fair", "a2", 19.99), sale("Book Fair", "a3", 19.99)] }, novel: { hist: [sale("In Person", "b", 21)] } };
    const base = { books, states, taxCenter: { settings: { baseCurrency: "CAD" } }, fxRateCache: {} } as any;
    const file = taxSeasonFile(withTaxInUse(base, settings, "CAD", items), "2026", { pressName: "Shop", today: "2026-12-05" }, "CAD").text;
    const ledgerRows = ["a", "a2", "a3"].map((k) => row("mug", k, 19.99)).concat(row("novel", "b", 21));
    const m = taxPeriodModel({ orders: [], ledgerRows, states: states as any, period, currency: "CAD", inPerson: inPersonTaxInUse(settings, null, "CAD", items) });
    const [head, line] = file.replace(/"/g, "").split("\n").filter((l: string) => l.startsWith("Date,Sales before tax") || l.startsWith("2026-08-12"));
    const cells = Object.fromEntries(head.split(",").map((h: string, n: number) => [h.trim(), line.split(",")[n]]));
    expect([cells["GST"], cells["HST ON"]].map((v) => Math.round(Number(v) * 100))).toEqual([100, m.inPersonTaxed.find((t) => t.name === "HST ON")!.taxCents]);
    expect(file).toContain("HST ON at 13%, GST at 5% on books, included in the prices.");
  });
  it("names only the rates in use", () => {
    expect(inPersonWords(inPersonTaxInUse(ontario(), { settings: { inPersonTax: { rate: "13" } } }, "CAD")!.rule)).toBe("HST ON at 13%");
    const unregistered = ontario({ registered: false });
    expect(inPersonTaxInUse(unregistered, null, "CAD")).toBeNull();
  });
});
