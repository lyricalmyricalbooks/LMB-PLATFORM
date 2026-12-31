import { describe, expect, it } from "vitest";
import { byMonth, moneyEntries, monthName, namesWords, saleLook } from "./moneyList";
const books = [{ id: "mug", title: "Stoneware mug", author: "" }, { id: "cardigan", title: "Crochet cardigan", author: "Theo L" }];
const states = { mug: { hist: [{ id: "s1", chan: "Website" }, { id: "s2", chan: "Website" }, { id: "s3", chan: "Book Fair" }] }, cardigan: { hist: [{ id: "s4", chan: "Website" }] } };
const sale = (sourceId: string, itemId: string, baseAmount: number, more = {}) => ({ date: "2026-12-05", type: "Sale", isIncome: true, sourceType: "sale", sourceId, itemId, ref: itemId, baseAmount, origAmount: baseAmount, origCurrency: "CAD", qty: 1, cat: "Income", ...more });
const read = (rows: any[]) => moneyEntries(rows, saleLook({ books, states } as any), "CAD");

describe("money in and out, as people read it", () => {
  it("a day's sales on one channel are one line, with the postage in it; a fair is its own", () => {
    const list = read([sale("mug", "s1", 20), sale("mug", "s2", 20), sale("cardigan", "s4", 90), { ...sale("cardigan", "s4-shipping-income", 12), sourceType: "shippingIncome" }, sale("mug", "s3", 25)]);
    expect(list.map((e) => [e.title, e.note, e.cat, e.amount])).toEqual([["3 website sales", "Stoneware mug and Crochet cardigan", "Sales", 142], ["Stoneware mug", "Fair sale, order s3", "Fairs", 25]]);
    expect(list[0].items).toHaveLength(4);
    expect(list[0].pics.map((p) => p.id)).toEqual(["mug", "cardigan"]);
  });
  it("a voided sale never counts and never hides", () => {
    const [e] = read([sale("mug", "s1", 20), sale("mug", "s2", 20, { voided: true })]);
    expect(e).toMatchObject({ amount: 20, items: [{ voided: false }, { voided: true }] });
    expect(read([sale("mug", "s2", 0, { voided: true })])[0]).toMatchObject({ voided: true, amount: 0, title: "Voided sale", note: "Stoneware mug" });
  });
  it("a sale with no order number, or a number used twice, still goes under its own channel", () => {
    const hist = [{ sheetsId: "e1", num: "", chan: "Book Fair" }, { sheetsId: "e2", num: "", chan: "Website" }, { sheetsId: "e3", num: "7", chan: "Book Fair" }, { sheetsId: "e4", num: "7", chan: "Website" }];
    const rows = hist.map((h) => ({ ...sale("mug", h.num, 10), saleKey: h.sheetsId }));
    const list = moneyEntries(rows, saleLook({ books, states: { mug: { hist } } } as any), "CAD");
    expect(list.map((e) => [e.title, e.amount]).sort()).toEqual([["2 fair sales", 20], ["2 website sales", 20]]);
  });
  it("costs, makers and money in another currency", () => {
    const list = read([
      { date: "2026-12-04", type: "Business Exp.", sourceType: "businessExpense", itemId: 4, desc: "Canada Post", cat: "Shipping & Postage", baseAmount: 41.2, origAmount: 30, origCurrency: "USD" },
      { date: "2026-12-04", type: "Expense", sourceType: "artistPayout", sourceId: "cardigan", itemId: 1, baseAmount: 310, origAmount: 310, origCurrency: "CAD", desc: "Artist Payout (Crochet cardigan)" },
    ]);
    expect(list).toMatchObject([{ title: "Paid Theo L", note: "Crochet cardigan", way: "out", cat: "Makers" }, { title: "Canada Post", note: "No receipt yet", orig: { amount: 30, code: "USD" }, row: { itemId: 4 } }]);
  });
  it("a refund on a ticket is its own line of money out", () => {
    const ticket = { date: "2026-12-04", type: "Tickets", isIncome: true, sourceType: "ticket", itemId: "t1", desc: "Launch night (tickets)", baseAmount: 30 };
    const list = read([ticket, { ...ticket, itemId: "t1-refund1", desc: "Refund, Launch night (tickets)", baseAmount: -15, refund: true }]);
    expect(list.map((e) => [e.title, e.way, e.amount])).toEqual([["Launch night", "in", 30], ["Refund, Launch night", "out", 15]]);
  });
  it("groups under months and days, newest first", () => {
    const months = byMonth([{ day: "2026-11-30" }, { day: "2026-12-02" }, { day: "2026-12-05" }, { day: "2026-12-05" }]);
    expect(months.map((m) => [monthName(m.month), m.days.map((d) => [d.day, d.list.length])])).toEqual([["December", [["2026-12-05", 2], ["2026-12-02", 1]]], ["November", [["2026-11-30", 1]]]]);
    expect(namesWords(["a", "b", "c", "d", "d"])).toBe("a, b and 2 more");
  });
  it("a tip or a gift is named for what it is, and a booking isn't called one twice", () => {
    const one = (sourceType: string, desc: string) => read([{ date: "2026-12-04", type: "Sale", isIncome: true, sourceType, itemId: 1, desc, baseAmount: 5 }])[0];
    expect(one("bookingTip", "Tip (Colour class)")).toMatchObject({ title: "Tip", note: "Colour class" });
    expect(one("booking", "Colour class (booking)")).toMatchObject({ title: "Colour class", note: "Booking" });
  });
});
