import { describe, expect, it } from "vitest";
import { artistRows } from "./ArtistPayouts";
import { booksOf, makerKey, makersOf, makerView } from "./makerView";

const half = [{ revenueUpTo: null, artistPct: 50 }];
const book = (id: string, more: any = {}) => ({ id, title: id, author: "Rosa Field", currency: "CAD", profitTiers: half, coverUrl: "https://img.test/a.jpg", ...more });
const sale = (num: string, date: string, qty: number, price: number, more: any = {}) => ({ num, date, qty, price, chan: "Direct", ...more });
const today = "2026-12-23";
const view = (books: any[], states: any, more: any = {}) => makerView(books, states, { today, currency: "CAD", ...more });

describe("a maker's private page", () => {
  it("finds makers by name, whatever the spacing or capitals, and only with a share set", () => {
    const books = [book("a"), book("b", { author: " rosa  FIELD " }), book("c", { author: "Sam" , profitTiers: [] }), book("d", { author: "" })];
    expect(makersOf(books)).toEqual([{ key: "rosa field", name: "Rosa Field", titles: ["a", "b"] }]);
    expect(booksOf(books, makerKey("Rosa Field")).map((b) => b.id)).toEqual(["a", "b"]);
    expect(booksOf(books, "")).toEqual([]);
  });

  it("counts this year's sales only, never voided, given away or returned copies", () => {
    const v = view([book("a")], { a: { hist: [sale("1", "2026-03-04", 2, 20), sale("2", "2025-12-31", 9, 20), sale("3", "2026-12-01", 1, 20, { voided: true }), sale("4", "2026-12-02", 1, 0, { gratuity: true }), sale("5", "2026-12-03", 3, 10)] } });
    expect(v.copies).toBe(5);
    expect(v.months[2]).toBe(2);
    expect(v.months[11]).toBe(3);
    expect(v.titles).toEqual([{ title: "a", copies: 5, earned: 35, currency: "CAD", cover: "https://img.test/a.jpg" }]);
  });

  it("a share that changes once the book has earned enough is right across the year's end", () => {
    const tiers = [{ revenueUpTo: 100, artistPct: 10 }, { revenueUpTo: null, artistPct: 50 }];
    // Newest first, as the stockroom keeps them. 2025 used the first 100; every 2026 sale is at half.
    const v = view([book("a", { profitTiers: tiers })], { a: { hist: [sale("2", "2026-02-01", 1, 40), sale("1", "2025-02-01", 5, 20)] } });
    expect(v.titles[0].earned).toBe(20);
  });

  it("owes exactly what Shares and royalties says, and lists this year's payments", () => {
    const books = [book("a")];
    const states = { a: { hist: [sale("1", "2026-03-04", 10, 20)], artistPayouts: [{ id: 1, date: "2026-04-15", amount: 30 }, { id: 2, date: "2025-04-15", amount: 5 }, { id: 3, date: "2026-07-15", amount: 9, voided: true }] } };
    const v = view(books, states);
    const [row] = artistRows({ books, states, taxCenter: null } as any);
    expect(v.owed).toEqual([{ currency: "CAD", amount: row.owed }]);
    expect(row.owed).toBe(65);
    expect(v.paid).toEqual([{ date: "2026-04-15", amount: 30, currency: "CAD" }]);
  });

  it("keeps currencies apart", () => {
    const v = view([book("a"), book("b", { currency: "USD" })], { a: { hist: [sale("1", "2026-03-04", 1, 20)] }, b: { hist: [sale("2", "2026-03-04", 1, 30)] } });
    expect(v.owed).toEqual([{ currency: "CAD", amount: 10 }, { currency: "USD", amount: 15 }]);
  });

  it("shows no amount owed when some records didn't load", () => {
    const v = view([book("a")], {}, { missing: ["a"] });
    expect(v.checking).toBe(true);
    expect(v.owed).toEqual([]);
  });

  it("never carries buyers, costs or unsafe pictures", () => {
    const v = view([book("a", { productionCost: 900, coverUrl: "javascript:alert(1)" })], { a: { hist: [sale("1", "2026-03-04", 1, 20, { buyer: "Dana Buyer", notes: "secret" })] } });
    expect(JSON.stringify(v)).not.toMatch(/Dana|secret|900|javascript/);
  });
});
