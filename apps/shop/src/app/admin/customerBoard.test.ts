import { describe, expect, it } from "vitest";
import { bestCustomers, dayWords, lastBought, namesInLine, quietCustomers, shareWords } from "./customerBoard";
import type { CustomerRow } from "./customerInsights";

const who = (name: string, totalSpent: number, extra: Partial<CustomerRow> = {}) => ({ key: name, email: `${name}@example.com`, name, orderCount: 1, totalSpent, lastOrderAt: 1, segment: "new", orders: [], ...extra }) as CustomerRow;

describe("the top of Customers", () => {
  it("says a share the way a person would", () => {
    expect(shareWords(0.34)).toBe("about a third");
    expect(shareWords(0.49)).toBe("about half");
    expect(shareWords(0.41)).toBe("41%");
  });
  it("names the three biggest and their part of all sales", () => {
    const best = bestCustomers([who("a", 100), who("b", 100), who("c", 100), who("d", 60), who("e", 60), who("f", 60), who("g", 0)])!;
    expect(best.people.map((c) => c.name)).toEqual(["a", "b", "c"]);
    expect(best.words).toBe("Three people make up 63% of your sales");
  });
  it("only counts heads while there are few buyers, and says nothing with none", () => {
    expect(bestCustomers([who("a", 10)])!.words).toBe("One person has bought from you so far");
    expect(bestCustomers([who("a", 10), who("b", 5)])!.words).toBe("2 people have bought from you so far");
    expect(bestCustomers([who("a", 0, { orderCount: 0 })])).toBeNull();
  });
  it("puts the biggest quiet buyers first and names them", () => {
    const quiet = quietCustomers([who("Ann B", 5, { segment: "at-risk" }), who("Bo", 90, { segment: "vip-lapsed" }), who("Cy", 200)]);
    expect(quiet.map((c) => c.name)).toEqual(["Bo", "Ann B"]);
    expect(namesInLine(quiet)).toBe("Bo and Ann");
    expect(namesInLine([who("A", 1), who("B", 1), who("C", 1), who("D", 1)])).toBe("A, B and 2 more");
  });
  it("finds what the newest order held, past a free gift", () => {
    const c = who("a", 1, { orders: [{ createdAt: "2026-01-01", items: [{ id: "old", title: "Old" }] }, { createdAt: "2026-02-01", items: [{ id: "gift", promoGift: true }, { id: "mug", title: "Mug" }] }] });
    expect(lastBought(c)).toEqual({ id: "mug", title: "Mug" });
    expect(lastBought(who("a", 1))).toBeNull();
  });
  it("words a day", () => {
    const now = new Date("2026-12-23T12:00:00");
    expect(dayWords(now.getTime(), 0, now)).toBe("Today");
    expect(dayWords(new Date("2026-12-14T12:00:00").getTime(), 9, now)).toBe("Dec 14");
    expect(dayWords(new Date("2025-12-14T12:00:00").getTime(), 374, now)).toBe("Dec 14, 2025");
  });
});
