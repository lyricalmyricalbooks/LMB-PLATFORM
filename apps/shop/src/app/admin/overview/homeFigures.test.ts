import { describe, expect, it } from "vitest";
import { agoText, dueText, greeting, itemsLine, quote, recentBest, todayFigures, weekNote } from "./homeFigures";
import { feeWords } from "./homeBookings";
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
    expect(weekNote(20, 40)).toMatch(/20\.00 of it today\. .*40\.00 the week before\.$/);
    expect(weekNote(0, 0)).toBe("Nothing yet today.");
  });

  it("keeps something to show in a quiet stretch: the last twelve weeks, and the month's best sellers", () => {
    const old = { ...order(40, NOON - 16 * 86_400_000), items: [{ id: "mug", title: "Mug", quantity: 2, price: 15 }, { id: "bowl", title: "Bowl", quantity: 1, price: 10 }] } as any;
    const f = todayFigures([old], null, NOON);
    expect(Math.max(...f.bars)).toBe(0);
    expect(f.weeks).toHaveLength(12);
    expect(f.weeks.slice(-3)).toEqual([40, 0, 0]);
    expect(recentBest([old], NOON)).toMatchObject({ title: "Best sellers, last 30 days", rows: [{ id: "mug", units: 2 }, { id: "bowl", units: 1 }] });
    expect(recentBest([{ ...old, createdAt: new Date(NOON).toISOString() }], NOON).title).toBe("Best sellers this week");
    // One product this week is no ranking, so it looks further back.
    expect(recentBest([old, { ...old, id: "new", createdAt: new Date(NOON).toISOString(), items: [{ id: "mug", title: "Mug", quantity: 1, price: 15 }] }], NOON).title).toBe("Best sellers, last 30 days");
    expect(recentBest([], NOON).rows).toEqual([]);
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

describe("the small tiles' words", () => {
  it("says how late an invoice is, or when it is due", () => {
    expect(dueText("2026-12-22", "2026-12-24")).toBe("2 days late");
    expect(dueText("2026-12-23", "2026-12-24")).toBe("1 day late");
    expect(dueText("2026-12-24", "2026-12-24")).toBe("Due today");
    expect(dueText("2026-12-25", "2026-12-24")).toBe("Due tomorrow");
    expect(dueText("2027-01-03", "2026-12-24")).toBe("Due in 10 days");
    expect(dueText("", "2026-12-24")).toBe("No due date");
  });

  it("cuts a long message at a word, and says when it came", () => {
    expect(quote("Hello   there\nMia")).toBe("Hello there Mia");
    expect(quote("one two, three four", 9)).toBe("one two…");
    expect(agoText(NOON - 20_000, NOON)).toBe("just now");
    expect(agoText(NOON - 2 * 3_600_000, NOON)).toBe("2 hours ago");
    expect(agoText(NOON - 86_400_000, NOON)).toBe("yesterday");
  });
});
