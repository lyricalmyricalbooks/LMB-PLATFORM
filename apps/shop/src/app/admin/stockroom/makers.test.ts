import { describe, expect, it } from "vitest";
import { amountSteps, makerList, makerStatement, owedTotals, paySteps, progressWords, shareWords, undoPayment, withShares } from "./makers";
import { slipsComing, slipsCsv, slipsYear, withMakerDetails, yearSlips } from "./yearSlips";
import { slipsDue } from "../../../shared/taxDates";

type Row = Record<string, any>;
const book = (id: string, title: string, author: string, pct = 50): Row => ({ id, title, author, currency: "CAD", productionCost: 0, profitTiers: [{ revenueUpTo: null, artistPct: pct }] });
const sold = (qty: number, price: number): Row => ({ hist: [{ num: 1, date: "2026-10-01", qty, price, channel: "Shop" }], revenue: qty * price, artistPayouts: [] });
const shop = () => ({
  books: [book("mug", "Blue mug", "Ana Ruiz"), book("bowl", "Bowl", "ana  ruiz", 40), book("print", "Moth print", "Bo Lind"), { id: "own", title: "Our own", author: "Us", currency: "CAD" }] as Row[],
  states: { mug: sold(4, 20), bowl: sold(1, 50), print: sold(0, 0), own: sold(9, 9) } as Record<string, Row>,
});
const list = (s = shop()) => makerList(s as any);
const pay = (s: ReturnType<typeof shop>, steps: { bookId: string; step: (x: Row) => Row }[]) => { for (const { bookId, step } of steps) s.states[bookId] = step(structuredClone(s.states[bookId])); return s; };

describe("makers", () => {
  it("puts one maker's products in one row, and leaves out what nobody shares in", () => {
    const [ana, bo] = list();
    expect(ana).toMatchObject({ name: "Ana Ruiz", owed: 60, earned: 60, had: 0 });
    expect(ana.products.map((p) => p.title)).toEqual(["Blue mug", "Bowl"]);
    expect(bo).toMatchObject({ name: "Bo Lind", owed: 0 });
    expect(list()).toHaveLength(2);
    expect(owedTotals(list())).toEqual([{ currency: "CAD", amount: 60 }]);
    expect(shareWords(shop().books[1])).toBe("40%");
  });

  it("pays everything a maker is owed, and undoes it", () => {
    const s = shop(), all = pay(s, paySteps(list(s)[0], s.books, { date: "2026-12-24", method: "Cheque", notes: "" }));
    const ana = list(all).find((m) => m.name === "Ana Ruiz")!;
    expect(ana).toMatchObject({ owed: 0, had: 60 });
    expect(ana.payments.map((p) => p.moved).sort()).toEqual([20, 40]);
    for (const p of ana.payments) all.states[p.bookId] = undoPayment(p.id)(all.states[p.bookId]);
    expect(list(all)[0].owed).toBe(60);
  });

  it("spreads another amount over what is owed, writes it once, and the rest is ahead", () => {
    const s = shop(), steps = amountSteps(list(s)[0], s.books, 70, { id: "p1", date: "2026-12-24", method: "Cash", notes: "" });
    pay(pay(s, steps), steps);
    const ana = list(s).find((m) => m.name === "Ana Ruiz")!;
    expect(ana.payments).toHaveLength(2);
    expect(ana.payments.reduce((n, p) => n + p.pay, 0)).toBe(70);
    expect(ana.owed).toBe(-10);
    expect(progressWords(ana).text).toContain("paid ahead");
    expect(makerStatement(ana, { shop: "Test Goods", day: "December 24, 2026" })).toContain("ahead. Your next sales earn it back.");
    for (const p of ana.payments) s.states[p.bookId] = undoPayment(p.id)(s.states[p.bookId]);
    expect(list(s)[0].owed).toBe(60);
    expect(() => amountSteps(list(s)[0], s.books, 5, { id: "x", date: "2026-02-31", method: "", notes: "" })[0].step({})).toThrow(/real date/);
  });

  it("keeps a long statement inside one email", () => {
    const books = Array.from({ length: 90 }, (_, i) => book(`b${i}`, `Product number ${i} with a long name`, "Ana Ruiz"));
    const text = makerStatement(list({ books, states: Object.fromEntries(books.map((b) => [b.id, sold(2, 10)])) })[0], { shop: "Test Goods", day: "December 24, 2026" });
    expect(text.length).toBeLessThan(4000);
    expect(text).toContain("We owe you");
    expect(text).toMatch(/And \d+ more/);
  });

  it("sets and ends a share, and refuses one with no name", () => {
    const next = withShares(["own"], "Cy", 30)({ own: { title: "Our own" }, mug: { title: "Blue mug" } });
    expect(next).toMatchObject({ own: { author: "Cy", profitTiers: [{ artistPct: 30 }] }, mug: { title: "Blue mug" } });
    expect(withShares(["own"], "", 0)(next).own).toMatchObject({ author: "Cy", profitTiers: [] });
    expect(() => withShares(["own"], " ", 30)({ own: {} })).toThrow(/name/);
    expect(() => withShares(["gone"], "Cy", 30)({})).toThrow(/no longer/);
  });
});

describe("year-end slips", () => {
  const paid = (amount: number, method = "Cheque") => { const s = shop(); return pay(s, amountSteps(list(s)[0], s.books, amount, { id: "p", date: "2026-12-01", method, notes: "" })); };
  const slip = (amount: number, details: Row, country: "CA" | "US" = "CA", method?: string) => {
    const s = paid(amount, method), makers = list(s), key = makers.find((m) => m.name === "Ana Ruiz")!.key;
    return yearSlips({ makers, taxCenter: withMakerDetails(null, key, details), books: s.books, year: "2026", country })[0];
  };
  it("names the form and the box, from the amount each office starts at", () => {
    expect(slip(50, { kind: "royalty" })).toMatchObject({ state: "slip", form: "T5", box: "17" });
    expect(slip(49, { kind: "royalty" }).state).toBe("under");
    expect(slip(500, { kind: "work" }).state).toBe("under");
    expect(slip(501, { kind: "work" })).toMatchObject({ state: "slip", form: "T4A", box: "048" });
    expect(slip(10, { kind: "royalty" }, "US")).toMatchObject({ state: "slip", form: "1099-MISC", box: "2" });
    expect(slip(1999, { kind: "work" }, "US").state).toBe("under");
    expect(slip(2000, { kind: "work" }, "US")).toMatchObject({ state: "slip", form: "1099-NEC", box: "1a" });
  });
  it("asks when nobody said what it was for, and leaves goods and US card payments out", () => {
    expect(slip(80, {}).state).toBe("ask");
    expect(slip(80, { kind: "goods" }).state).toBe("none");
    expect(slip(80, { kind: "royalty" }, "US", "Card or payment app")).toMatchObject({ state: "under", amount: 0 });
    expect(slip(80, { kind: "royalty", away: true })).toMatchObject({ state: "slip", form: "NR4" });
    expect(slipsCsv([slip(80, { kind: "royalty", address: "1 Elm St\nHalifax" })], "2026", "CAD").text).toContain("1 Elm St, Halifax");
  });
  it("puts them on the dates line only when somebody was paid", () => {
    expect(slipsComing({ ...shop(), taxCenter: null }, "CA", 2026)).toBe(false);
    expect(slipsComing({ ...paid(80), taxCenter: null }, "CA", 2026)).toBe(true);
    expect([slipsDue("CA", 2026), slipsDue("US", 2026)]).toEqual(["2027-03-01", "2027-02-01"]);
  });
  it("shows last year's slips until the day they are due, then the year picked", () => {
    const makers = list(paid(80));
    expect(slipsYear(makers, "CA", "2027", "2027-01-02")).toBe("2026");
    expect(slipsYear(makers, "CA", "2027", "2027-03-01")).toBe("2026");
    expect(slipsYear(makers, "CA", "2027", "2027-03-02")).toBe("2027");
    expect(slipsYear(makers, "US", "2027", "2027-02-02")).toBe("2027");
    expect(slipsYear(makers, "CA", "2026", "2027-01-02")).toBe("2026");
    expect(slipsYear(makers, "CA", "2026", "2026-12-28")).toBe("2026");
    expect(slipsYear(list(), "CA", "2027", "2027-01-02")).toBe("2027");
  });
});
