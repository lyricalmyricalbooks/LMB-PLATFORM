// Tax on till and fair sales, counted on the sales tax return (1 January 2027).
import { describe, expect, it } from "vitest";
import { taxSeasonFile } from "@stockroom/tax-season.js";
import { inPersonTaxInUse, inPersonWords, itemTaxOf, withInPersonTax, withTaxInUse } from "./inPersonTax";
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

  it("leaves a product sold without tax out in a shop with a single rate, also once that return is sent", () => {
    const one = ontario(); one.taxes.rates = one.taxes.rates.slice(0, 1);
    const rows = [row("free", "c", 113), row("mug", "a", 113)], r = q3(input(one, rows));
    expect(lines(r)).toMatchObject({ 101: 21300, 103: 1300 });
    const sent = JSON.parse(JSON.stringify(withFiled(null, r, "", "2026-10-20T12:00:00Z")));
    expect(q3({ ...input(one, rows, sent), inPerson: inPersonTaxInUse(one, sent, "CAD") })).toMatchObject({ netCents: 1300, changedCents: 0 });
  });

  it("counts a kind's own rate in a shop that has no rate for everything else", () => {
    const books = ontario(); books.taxes.rates = books.taxes.rates.slice(1, 2);
    const i = input(books, [row("novel", "b", 21), row("mug", "a", 113), row("loose", "d", 50)]);
    expect(lines(q3(i))).toMatchObject({ 101: 2000 + 11300 + 5000, 103: 100 });
    const checks = taxPeriodModel({ orders: [], ledgerRows: i.ledgerRows, states: hist, period, currency: "CAD", inPerson: i.inPerson }).checks.map((c) => c.text);
    expect(checks).toContain("1 till or fair sale counted with GST at 5% on books, in the prices");
    expect(checks.find((t) => t.includes("not matched"))).toMatch(/so no tax is counted$/);
    const sale = { sheetsId: "b", id: "b", num: "b", chan: "In Person", qty: 1, price: 21, date: "2026-08-12", cur: "CAD" };
    const base = { books: [{ id: "novel", title: "Novel" }], states: { novel: { hist: [sale] } }, taxCenter: { settings: { baseCurrency: "CAD" } }, fxRateCache: {} } as any;
    expect(taxSeasonFile(withTaxInUse(base, books, "CAD", items), "2026", { pressName: "Shop", today: "2026-12-05" }, "CAD").text).toContain("Tax: GST at 5% on books, included in the prices.");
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

  it("is right as soon as a typed rate is cleared, with the page still open", () => {
    // moneyRecords.ts reads what each item is even while the typed rate is in use, so it is there when the rate goes.
    const rows = [row("novel", "b", 105), row("free", "c", 40)], tc = { settings: { inPersonTax: { rate: "13" } } };
    expect(lines(q3(input(ontario(), rows, tc)))[103]).toBe(Math.round(14500 - 14500 / 1.13));
    expect(lines(q3(input(ontario(), rows, withInPersonTax(tc, { rate: "", bookName: "", included: true }))))[103]).toBe(500);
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

  it("keeps what each item was when it was sent: matching it, or losing the match, later changes nothing sent", () => {
    const rows = [row("novel", "b", 1050), row("novel", "b", 21, "2026-10-12")], settings = ontario();
    const now = (known: any, tc: any, s = settings) => salesTaxReturns({ ...input(s, rows, tc), inPerson: inPersonTaxInUse(s, tc, "CAD", known) });
    const at = (all: any[], start: string) => all.find((r) => r.period.start === start)!;
    for (const [known, later, cents] of [[items, undefined, 5000], [undefined, items, 12080]] as const) {
      const sent = JSON.parse(JSON.stringify(withFiled(null, at(now(known, null), "2026-07-01"), "", "2026-10-20T12:00:00Z")));
      expect(sent.salesTaxReturns[at(now(known, null), "2026-07-01").key].netCents).toBe(cents);
      for (const tc of [sent, { ...sent, settings: { inPersonTax: { rate: "13" } } }, { ...sent, settings: { inPersonTax: { rate: "0" } } }]) {
        const all = now(later, tc);
        expect(at(all, "2026-07-01")).toMatchObject({ netCents: cents, changedCents: 0 });
        expect(at(all, "2026-10-01").carriedFrom).toEqual({});
      }
    }
  });

  it("gives the Quick Method's 1% on the first $30,000 to what earlier returns really counted", () => {
    const quick = ontario({ method: "quick" }), rows = [row("mug", "a", 28250, "2026-02-10"), row("mug", "a", 11300, "2026-05-10")];
    const key = "ca-cra:2026-01-01~2026-03-31", credit = (tc: any) => lines(salesTaxReturns(input(quick, rows, tc)).find((r) => r.period.start === "2026-04-01"))[107];
    expect(credit({ salesTaxReturns: { [key]: { filedAt: "2026-04-20T12:00:00Z", netCents: 0 } } })).toBe(11300);
    expect(credit(null)).toBe(1750);
    // A monthly filer's year has more returns than the page lists.
    const monthly = ontario({ method: "quick", frequency: "monthly" }), jan = { salesTaxReturns: { "ca-cra:2026-01-01~2026-01-31": { filedAt: "2026-02-20T12:00:00Z", netCents: 0 } } };
    const october = (tc: any) => lines(salesTaxReturns(input(monthly, [row("mug", "a", 28250, "2026-01-10"), row("mug", "a", 11300, "2026-10-10")], tc), 3).find((r) => r.period.start === "2026-10-01"))[107];
    expect([october(jan), october(null)]).toEqual([11300, 1750]);
  });

  it("says about what a Quick Method return left out by the Quick Method's share, not the whole tax", () => {
    const quick = ontario({ method: "quick" }), rows = [row("mug", "a", 113)], key = q3(input(quick, rows)).key;
    // 4.4% of $113 is $4.97, less the 1% credit of $1.13.
    expect(q3(input(quick, rows, { salesTaxReturns: { [key]: { filedAt: "2026-10-20T12:00:00Z", netCents: 0 } } })).missedInPersonCents).toBe(384);
  });

  it("keeps an older balance sheet as it was when the rate changes, or when a return went in without this tax", () => {
    const sheet = (settings: any, tc: any, asOf: string, price = 113) => { const i = input(settings, [row("mug", "a", price)], tc);
      const p = taxPosition({ tax: { setup: i.setup, home: "ON", services: false, inPerson: i.inPerson }, orders: [], ledgerRows: i.ledgerRows, states: hist, taxCenter: tc, currency: "CAD", asOf }); return [p.owedCents, p.heldCents]; };
    const own = (included: boolean, rate = "13") => ({ settings: { inPersonTax: { rate, included } } });
    const sent = (tc: any, price = 113) => ({ ...withFiled(tc, q3(input(ontario(), [row("mug", "a", price)], tc)), "", "2026-10-20T12:00:00Z") }) as any;
    const plain = { salesTaxReturns: { "ca-cra:2026-07-01~2026-09-30": { filedAt: "2026-10-20T12:00:00Z", netCents: 0 } } };
    for (const day of ["2026-09-30", "2026-12-05"]) {
      expect(sheet(ontario(), plain, day)).toEqual([0, 0]);
      expect(sheet(ontario(), { ...plain, ...own(false) }, day)).toEqual([0, 0]);
      expect(sheet(ontario(), { ...sent(own(true)), ...own(true, "15") }, day)).toEqual([1300, 0]);
      expect(sheet(ontario(), { ...sent(own(true)), ...own(false) }, day)).toEqual([1300, 0]);
      expect(sheet(ontario(), { ...sent(own(false), 100), ...own(true) }, day, 100)).toEqual([1300, 1300]);
    }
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
