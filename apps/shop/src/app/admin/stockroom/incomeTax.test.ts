import { describe, expect, it } from "vitest";
import { incomeTaxReturn, lineFor, returnAsText, withDateDone, withLines, withRuns, type IncomeTaxReturn } from "./incomeTax";
import { countSheet, countValue, stockCountOf, stockDifference, withStockCount } from "./stockCount";

const cost = (id: number, cat: string, amount: number, more: Record<string, unknown> = {}) => ({ id, date: "2026-03-05", cat, desc: cat, amount, baseAmount: amount, currency: "CAD", ...more });
const make = (taxCenter: Record<string, unknown> = {}, expenses: any[] = []): any => ({
  books: [{ id: "a", title: "Bowl", currency: "CA$", maxPrint: 100, productionCost: 500, profitTiers: [{ revenueUpTo: null, artistPct: 50 }] }],
  states: { a: { stock: 60, hist: [{ id: 1, date: "2026-03-01", qty: 40, price: 50, chan: "Website", shippingPaid: 20 }] } },
  taxCenter: { businessExpenses: expenses, ...taxCenter }, fxRateCache: {},
});
/** Whatever is on the return, the list of differences explains it to the cent. */
const ties = (r: IncomeTaxReturn) => expect(r.booksProfit + r.bridge.reduce((n, b) => n + b.amount, 0)).toBeCloseTo(r.profit, 2);
const row = (r: IncomeTaxReturn, id: string) => [...r.rows, ...r.claims].find((x) => x.id === id);

describe("the income tax return", () => {
  it("puts sales, making, shares and each kind of cost on the form's lines", () => {
    const r = incomeTaxReturn(make({}, [cost(1, "Marketing & Advertising", 100), cost(2, "Shipping & Postage", 30), cost(3, "Packaging Materials", 20), cost(4, "Materials & Supplies", 40)]), "2026", { country: "CA" });
    expect(r).toMatchObject({ form: "form T2125", numbered: true, unsorted: [] });
    expect(r.rows.map((x) => [x.code, x.amount])).toEqual([["8299", 2020], ["8518", -240], ["8521", -100], ["9275", -50], ["9270", -1000]]);
    expect(row(r, "other")!.note).toBe("Makers' shares");
    expect(r.profit).toBe(630);
    expect(r.madeTwice).toBe(40);
    ties(r);
  });
  it("counts half of meals, takes off the sales tax that comes back, and swaps a big purchase for its yearly part", () => {
    const costs = [cost(1, "Meals & Entertainment", 80), cost(2, "Office Supplies", 113, { taxPaid: 13 }), cost(3, "Equipment & Tools", 1130, { taxPaid: 130, capital: true, big: { kind: "equipment", way: "rest", rate: 20, first: 30 } })];
    const r = incomeTaxReturn(make({}, costs), "2026", { country: "CA", taxComesBack: true });
    expect(row(r, "meals")).toMatchObject({ amount: -40, note: "Half of what you spent" });
    expect(row(r, "supplies")!.amount).toBe(-100);
    expect(row(r, "big")).toMatchObject({ code: "9936", amount: -300 });
    ties(r);
    // Without the tax coming back, it stays part of the cost.
    expect(row(incomeTaxReturn(make({}, costs), "2026", { country: "CA" }), "supplies")!.amount).toBe(-113);
  });
  it("never lets the home make a loss, and a company has no home claim", () => {
    const home = { homeYears: { "2026": { way: "share", unit: "rooms", room: 1, home: 2, hours: 0, months: 12, costs: { rent: 20000 } } } };
    const r = incomeTaxReturn(make(home), "2026", { country: "CA" });
    expect(r.profit).toBe(0);
    expect(row(r, "home")).toMatchObject({ code: "9945", amount: -820, note: "It can't make a loss" });
    expect(r.homeLeft).toBe(9180);
    ties(r);
    const company = incomeTaxReturn(make({ ...home, incomeTax: { runs: "company" } }, [cost(1, "Home Office", 50)]), "2026", { country: "CA" });
    expect(row(company, "home")).toBeUndefined();
    expect(row(company, "rent")).toMatchObject({ amount: -50, code: "" });
    ties(company);
  });
  it("asks for a line for a kind of cost it doesn't know, and keeps the owner's pick", () => {
    const kiln = [cost(1, "Kiln firing", 70), cost(2, "Kiln firing", 30)];
    const before = incomeTaxReturn(make({}, kiln), "2026", { country: "CA" });
    expect(before.unsorted).toEqual([{ cat: "Kiln firing", count: 2, amount: 100 }]);
    const after = incomeTaxReturn(make(withLines(null, { "Kiln firing": "utilities" }), kiln), "2026", { country: "CA" });
    expect(after.unsorted).toEqual([]);
    expect(row(after, "utilities")).toMatchObject({ code: "9220", amount: -100 });
    expect(lineFor("Kiln firing", "CA", { "Kiln firing": "nowhere" }, "me")).toEqual({ line: "other", known: false });
    expect(withLines(withLines(null, { A: "rent" }), { A: "" }).incomeTax.lines).toEqual({});
  });
  it("leaves out a cost that is already in what the products cost to make, and stops asking", () => {
    const clay = [cost(1, "Materials & Supplies", 40)];
    const r = incomeTaxReturn(make(withLines(null, { "Materials & Supplies": "out" }), clay), "2026", { country: "CA" });
    expect(row(r, "goods")!.amount).toBe(-200);
    expect(r.madeTwice).toBe(0);
    ties(r);
    expect(incomeTaxReturn(make(withLines(null, { "Materials & Supplies": "goods" }), clay), "2026", { country: "CA" }).madeTwice).toBe(0);
  });
  it("uses the 2026 Schedule C lines in a US shop, and no numbers where the form has others", () => {
    const costs = [cost(1, "Sales Processing Fees", 10), cost(2, "Packaging Materials", 5)];
    expect(incomeTaxReturn(make({}, costs), "2026", { country: "US" }).rows.map((x) => x.code)).toEqual(["1", "4", "10", "22", "27b"]);
    expect(incomeTaxReturn(make({}, costs), "2025", { country: "US" }).numbered).toBe(false);
    expect(incomeTaxReturn(make({ incomeTax: { runs: "partnership" } }), "2026", { country: "US" })).toMatchObject({ form: "Form 1065", numbered: false });
  });
  it("copies the lines in the form's order, with the stock lines once both counts are in", () => {
    const tc = withStockCount(null, "2026", { at: "2026-12-31", value: 290, expected: 300, opening: 100, items: { a: 58 } });
    const r = incomeTaxReturn(make(tc), "2026", { country: "CA" });
    // 40 sold at 5 each, and 10 of stock missing.
    expect(row(r, "goods")).toMatchObject({ amount: -210, note: "Opening stock, plus what you made, less closing stock" });
    expect(r.stock).toEqual({ counted: true, opening: 100, made: 400, closing: 290, difference: 10 });
    ties(r);
    const text = returnAsText(r, "2026", (n) => n.toFixed(2)).split("\n");
    expect(text.slice(0, 6)).toEqual(["Business income, 2026", "8299\tEverything you sold\t2020.00", "8300\tOpening stock\t100.00", "8320\tWhat you made or bought\t400.00", "8500\tClosing stock\t290.00", "8518\tCost of what you sold\t210.00"]);
    expect(text.at(-1)).toBe("\tProfit for your return\t810.00");
  });
});

describe("the year-end count", () => {
  it("values what was counted, taking the books' word for a row left empty and for stock out with stockists", () => {
    const input = make();
    input.states.a.stores = [{ name: "Harbour", outstanding: 10 }];
    const rows = countSheet(input.books, input.states, {});
    expect(rows).toEqual([{ id: "a", title: "Bowl", expected: 60, away: 10, unitCost: 5, noRate: false }]);
    expect(countValue(rows, { a: "58" })).toEqual({ value: 340, expected: 350, counted: 1, items: { a: 58 } });
    expect(countValue(rows, { a: "" })).toMatchObject({ value: 350, counted: 0 });
  });
  it("is kept by year, and can be taken back", () => {
    const tc = withStockCount(null, "2026", { at: "2026-12-31", value: 1, expected: 3, opening: null, items: {} });
    expect(stockDifference(tc, "2026")).toBe(2);
    expect(stockDifference(tc, "2025")).toBe(0);
    expect(stockCountOf(withStockCount(tc, "2026", null), "2026")).toBeNull();
  });
});

it("remembers when the owner said what they run, and ticks a date on and off", () => {
  const tc = withRuns({ taxPot: { percent: 22 } }, { runs: "me" }, "2026-12-24");
  expect(tc).toEqual({ taxPot: { percent: 22 }, incomeTax: { runs: "me", since: "2026-12-24" } });
  const done = withDateDone(tc, "income:2026:pay", "2027-04-20");
  expect(done.incomeTax).toMatchObject({ runs: "me", done: { "income:2026:pay": "2027-04-20" } });
  expect(withDateDone(done, "income:2026:pay", "").incomeTax.done).toEqual({});
});
