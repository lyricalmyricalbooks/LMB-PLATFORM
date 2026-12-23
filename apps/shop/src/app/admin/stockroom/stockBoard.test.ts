import { describe, expect, it } from "vitest";
import { byUrgency, inView, paceOf, restockFirst, soldByMonth, stockWords, weeksLeft } from "./stockBoard";
import type { SaleRow } from "./sales";
import type { ItemStock } from "./stock";

const sale = (bookId: string, date: string, qty: number, extra: Partial<SaleRow> = {}) => ({ bookId, date, qty, kind: "sale", voided: false, gift: false, ...extra }) as SaleRow;
const item = (id: string, level: ItemStock["level"], extra: Partial<ItemStock> = {}) => ({ id, title: id, level, onHand: 10, sold: 5, onConsignment: 0, ...extra }) as ItemStock;
const today = "2026-12-23";

describe("Stock and sales, how fast things leave", () => {
  it("counts the last thirty days of real sales only", () => {
    const rows = [sale("mug", today, 3), sale("mug", "2026-11-24", 2), sale("mug", "2026-11-23", 9), sale("mug", today, 4, { voided: true }), sale("mug", today, 5, { gift: true }), sale("mug", today, 6, { kind: "consign" })];
    expect(paceOf(rows, today).get("mug")).toBe(5);
  });
  it("says how long the shelf lasts, and plain words when it can't", () => {
    expect(weeksLeft(30, 30)).toBeCloseTo(4.29, 1);
    expect(weeksLeft(30, 0)).toBeNull();
    expect(stockWords(item("a", "ok", { onHand: 30 }), 30)).toEqual({ text: "About 4 weeks left", tone: "warning" });
    expect(stockWords(item("a", "ok", { onHand: 2 }), 30).text).toBe("Days left");
    expect(stockWords(item("a", "ok", { onHand: 8 }), 30).text).toBe("About 1 week left");
    expect(stockWords(item("a", "ok", { onHand: 300 }), 30).text).toBe("Plenty");
    expect(stockWords(item("a", "low"), 0).text).toBe("Running low");
    expect(stockWords(item("a", "soldout", { onHand: 0 }), 30).text).toBe("Sold out");
  });
  it("restocks the fastest seller first, and nothing when the shelf is fine", () => {
    const items = [item("slow", "soldout", { onHand: 0 }), item("fast", "low"), item("fine", "ok")];
    expect(restockFirst(items, new Map([["fast", 9], ["fine", 50]]))?.id).toBe("fast");
    expect(restockFirst(items, new Map())?.id).toBe("slow");
    expect(restockFirst([item("fine", "ok")], new Map())).toBeNull();
    expect(restockFirst([item("fine", "ok"), item("going", "ok", { onHand: 20 })], new Map([["going", 30]]))?.id).toBe("going");
  });
  it("lists sold out first, then what runs out soonest, then by name", () => {
    const items = [item("a", "ok", { onHand: 900 }), item("b", "ok", { onHand: 30 }), item("c", "ok", { onHand: 10 }), item("d", "soldout", { onHand: 0 })];
    expect(byUrgency(items, new Map([["b", 30], ["c", 30]])).map((i) => i.id)).toEqual(["d", "c", "b", "a"]);
  });
  it("filters by what the tab says", () => {
    expect(inView(item("a", "watch"), "low")).toBe(true);
    expect(inView(item("a", "ok", { onHand: 30 }), "low", 30)).toBe(true);
    expect(inView(item("a", "ok"), "stockists")).toBe(false);
    expect(inView(item("a", "ok", { onConsignment: 2 }), "stockists")).toBe(true);
  });
  it("adds up months across a new year", () => {
    expect(soldByMonth([sale("mug", "2026-12-30", 2), sale("mug", "2027-01-04", 3), sale("other", "2027-01-04", 8)], "mug", "2027-01-05", 2)).toEqual([{ month: "2026-12", qty: 2 }, { month: "2027-01", qty: 3 }]);
  });
});
