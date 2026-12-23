import { describe, expect, it } from "vitest";
import { greeting, itemsLine, recentBest, todayFigures, weekLine } from "./HomeToday";
import { bookingsLine, shopLine } from "./HomeHead";
import { feeWords } from "./HomeServices";
import { shopDayKey } from "../../lib/shopDay";

const NOON = Date.parse("2026-11-10T17:00:00Z"); // 12:00 in Toronto
const order = (total: number, at: number) => ({ id: String(total), paymentStatus: "paid", total, createdAt: new Date(at).toISOString(), items: [] });

describe("Home", () => {
  it("greets by the shop's clock and first name, never with an email", () => {
    expect(greeting("Julian Smith", Date.parse("2026-11-10T14:00:00Z"))).toBe("Good morning, Julian");
    expect(greeting("Julian", NOON)).toBe("Good afternoon, Julian");
    expect(greeting("owner@example.com", Date.parse("2026-11-11T01:00:00Z"))).toBe("Good evening");
  });

  it("adds the till's takings in the shop's currency to today's website sales, today the last bar", () => {
    const fair = { day: shopDayKey(NOON), fair: "Harbour Fair", sales: 2, units: 3, totals: [{ cur: "CAD", amount: 30 }, { cur: "USD", amount: 10 }], methods: [], titles: [], upload: { tone: "ok", text: "Uploaded" } };
    const f = todayFigures([order(20, NOON), order(5, NOON - 86_400_000), { ...order(99, NOON), isTest: true }] as any, fair, NOON);
    expect(f.total).toBe(50);
    expect(f.siteSales).toBe(1);
    expect(f.tillSales).toBe(2);
    expect(f.bars).toHaveLength(12);
    expect(f.bars.slice(-2)).toEqual([5, 50]);
  });

  it("sets the last seven days against the seven before", () => {
    const f = todayFigures([order(20, NOON), order(5, NOON - 86_400_000), order(40, NOON - 8 * 86_400_000)] as any, null, NOON);
    expect([f.week, f.lastWeek]).toEqual([25, 40]);
    expect(weekLine(f.week, f.lastWeek)).toMatch(/25\.00, down from .*40\.00\.$/);
    expect(weekLine(40, 40)).toContain("the same as the week before");
    expect(weekLine(40, 0)).toContain("nothing the week before");
    expect(weekLine(0, 0)).toBe("");
  });

  it("keeps something to show in a quiet stretch: the last twelve weeks, and the month's best sellers", () => {
    const old = { ...order(40, NOON - 16 * 86_400_000), items: [{ id: "mug", title: "Mug", quantity: 2, price: 20 }] } as any;
    const f = todayFigures([old], null, NOON);
    expect(Math.max(...f.bars)).toBe(0);
    expect(f.weeks).toHaveLength(12);
    expect(f.weeks.slice(-3)).toEqual([40, 0, 0]);
    expect(recentBest([old], NOON)).toMatchObject({ title: "Best sellers, last 30 days", rows: [{ id: "mug", units: 2 }] });
    expect(recentBest([{ ...old, createdAt: new Date(NOON).toISOString() }], NOON).title).toBe("Best sellers this week");
    expect(recentBest([], NOON).rows).toEqual([]);
  });

  it("sums the day up in one line under the greeting", () => {
    expect(shopLine(null, 20)).toBe("");
    expect(shopLine(0, 0)).toBe("Nothing needs you right now.");
    expect(shopLine(1, 0)).toBe("1 thing needs you.");
    expect(shopLine(3, 84)).toMatch(/^3 things need you\. You've taken .*84\.00 today\.$/);
    const booking = { start: new Date(NOON + 25 * 60_000).toISOString(), customer: { name: "Flo Example" } };
    expect(bookingsLine({ today: [booking], upcoming: [booking], next: booking } as any, NOON)).toMatch(/Flo is next at .*in 25 min\.$/);
    expect(bookingsLine({ today: [booking], upcoming: [], next: null } as any, NOON)).toContain("All finished.");
    expect(bookingsLine(null)).toBe("");
  });

  it("names the client when one missed visit can be charged, and counts them when there are more", () => {
    const visit = (name: string) => ({ start: "2026-11-10T15:00:00Z", noShow: true, customer: { name }, card: { brand: "visa", last4: "4242" }, lateFeeMinor: 2000, currency: "CAD" }) as any;
    expect(feeWords([visit("Fay")])).toMatchObject({ title: "Fay didn't come", action: expect.stringMatching(/^Charge .*20/) });
    expect(feeWords([visit("Fay"), visit("Gus")])).toMatchObject({ detail: expect.stringContaining("and 1 more"), action: "Review fees" });
    expect(feeWords([])).toMatchObject({ detail: "" });
  });
});

describe("what an order holds, in a line", () => {
  it("names the first product and counts the rest", () => {
    expect(itemsLine([])).toBe("");
    expect(itemsLine([{ title: "Mug" }])).toBe("Mug");
    expect(itemsLine([{ name: "Mug" }, { title: "Bowl" }, { title: "Plate" }])).toBe("Mug and 2 more");
  });
});
