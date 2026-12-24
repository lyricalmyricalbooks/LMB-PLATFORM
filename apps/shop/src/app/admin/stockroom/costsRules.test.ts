// The sums behind Expenses and receipts: limits, costs logged twice, big purchases claimed over years, part of a home.
import { describe, expect, it } from "vitest";
import { bigOf, bigRows, bigYears, markBig, usualWay, type BigPurchase } from "./bigPurchases";
import { categoryBars, limitsOf, saveLimits, shownBars, tidyLimit, type CostLine } from "./costLines";
import { homeClaim, homeOf, homeProblem, saveHome, type HomeYear } from "./homeShare";
import { bothRight, loggedTwice, putBack, removeTwin, rowsOf } from "./loggedTwice";

const line = (id: string, more: Partial<CostLine> = {}): CostLine => ({ key: `biz:${id}`, id, scope: "business", itemId: "", itemTitle: "", date: "2026-12-12", desc: "Packing tape", vendor: "", cat: "Office", trip: "", ref: "",
  base: 23.6, noRate: false, amount: 23.6, currency: "CAD", taxPaid: 0, counts: 1, receipt: "missing", receipts: [], big: null, made: "", ...more });

describe("limits", () => {
  it("says how far over or near each category is, and leaves big purchases out", () => {
    const bars = categoryBars([line("a", { cat: "Fairs", base: 1410 }), line("b", { cat: "Rent", base: 950 }), line("c", { cat: "Tools", base: 3000, big: bigOf({ capital: true, date: "2026-01-02" }) })], { Fairs: 1100, Rent: 1000, Ads: 200 });
    expect(bars.map((b) => [b.name, b.spent, b.over, b.near])).toEqual([["Fairs", 1410, 310, false], ["Rent", 950, 0, true], ["Ads", 0, 0, false]]);
  });
  it("keeps each year's own limits, and one left empty has none", () => {
    const tc = saveLimits(saveLimits({ costLimits: { 2025: { Rent: 5 } } }, "2026", { Rent: 100, Ads: 50 }), "2026", { Rent: 120, Ads: 0 });
    expect(limitsOf(tc, "2026")).toEqual({ Rent: 120 }); expect(limitsOf(tc, "2025")).toEqual({ Rent: 5 });
  });
  it("adds the small ones up when there are too many, but never hides one that is over", () => {
    const bars = Array.from({ length: 12 }, (_, i) => ({ name: `c${i}`, spent: 100 - i, limit: i === 11 ? 1 : 0, over: i === 11 ? 88 : 0, near: false }));
    const { shown, rest } = shownBars(bars);
    expect(shown).toHaveLength(7); expect(shown.some((b) => b.name === "c11")).toBe(true); expect(rest!.count).toBe(5);
    expect(shown.reduce((n, b) => n + b.spent, 0) + rest!.spent).toBe(bars.reduce((n, b) => n + b.spent, 0));
  });
  it("starts from a tidy number", () => expect([84, 412, 1284, 6100].map(tidyLimit)).toEqual([90, 450, 1300, 6500]));
});

describe("logged twice", () => {
  const tc = { businessExpenses: [{ id: 1, desc: "Packing tape", amount: 23.6, date: "2026-12-12" }, { id: 2, desc: "Packing tape", amount: 23.6, date: "2026-12-13", receipt: "https://x/r.jpg", taxPaid: 2.7, vendor: "Paper Co" }, { id: 3, desc: "Rent" }] };
  const a = line("1"), b = line("2", { date: "2026-12-13", receipts: ["https://x/r.jpg"] });
  it("finds the pair, takes one out with its receipt kept, and undoes it", () => {
    const [t] = loggedTwice([a, b], tc, []);
    expect([t.drop.id, t.keep!.id]).toEqual(["1", "2"]);
    const before = rowsOf(tc, t), after = removeTwin(tc, t);
    expect(after.businessExpenses.map((e: any) => e.id)).toEqual([2, 3]);
    expect(putBack(after, before).businessExpenses.map((e: any) => e.id).sort()).toEqual([1, 2, 3]);
    const both = { ...t, keep: a, drop: b };
    expect(removeTwin(tc, both).businessExpenses[0]).toMatchObject({ id: 1, receipt: "https://x/r.jpg", taxPaid: 2.7, vendor: "Paper Co" });
  });
  it("never asks again once both are right, and says nothing of days apart, other words or costs the shop makes itself", () => {
    const [t] = loggedTwice([a, b], tc, []);
    expect(loggedTwice([a, b], bothRight(tc, t.id, "2026-12-24"), [])).toEqual([]);
    expect(loggedTwice([a, line("4", { date: "2026-12-20" })], tc, [])).toEqual([]);
    expect(loggedTwice([a, line("5", { desc: "Lunch" })], tc, [])).toEqual([]);
    expect(loggedTwice([line("6", { made: "repeat" }), line("7", { made: "ship:1" })], tc, [])).toEqual([]);
    expect(loggedTwice([line("8", { ref: "INV-1" }), line("9", { ref: "INV-2" })], tc, [])).toEqual([]);
  });
  it("spots a making cost that is on the product too", () => {
    const [t] = loggedTwice([line("1", { cat: "Printing & Production", amount: 900 })], tc, [{ id: "mug", title: "Mug", currency: "CAD", productionCost: 900 }]);
    expect(t).toMatchObject({ kind: "making", title: "Mug", keep: null });
  });
});

describe("big purchases", () => {
  const big = (more: Partial<BigPurchase>): BigPurchase => ({ kind: "equipment", name: "", part: 100, way: "rest", rate: 20, first: 30, claimed: {}, ...more });
  it("claims a part of what is left each year, all at once, or the same each year, never more than its price", () => {
    expect(bigYears(big({}), 1000, "2025-03-01", "2027").map((y) => y.claim)).toEqual([300, 140, 112]);
    expect(bigYears(big({ way: "once" }), 1000, "2025-03-01", "2026").map((y) => y.claim)).toEqual([1000, 0]);
    const even = bigYears(big({ way: "even", rate: 3 }), 100, "2025-03-01", "2028");
    expect(even.reduce((n, y) => n + y.claim, 0)).toBeCloseTo(100, 2); expect(even[3].claim).toBe(0);
  });
  it("follows what the owner really claimed", () => {
    const years = bigYears(big({ claimed: { 2025: 0, 2026: 5000 } }), 1000, "2025-03-01", "2026");
    expect(years.map((y) => [y.claim, y.left])).toEqual([[0, 1000], [1000, 0]]);
  });
  it("knows the usual way by kind, day and country", () => {
    expect(usualWay("equipment", "2026-09-15", "CA").way).toBe("once"); expect(usualWay("equipment", "2026-09-14", "CA")).toMatchObject({ way: "rest", first: 30, rate: 20 });
    expect(usualWay("vehicle", "2026-10-01", "CA")).toMatchObject({ way: "rest", first: 45 }); expect(usualWay("computer", "2025-01-01", "CA").way).toBe("once");
    expect(usualWay("equipment", "2024-06-01", "CA").first).toBe(20); expect(usualWay("vehicle", "2025-06-01", "US").way).toBe("once");
  });
  it("leaves out the sales tax that came back, and counts only the shop's part", () => {
    const tc = markBig({ businessExpenses: [{ id: 1, desc: "Laptop", amount: 1130, taxPaid: 130, date: "2025-05-01" }] }, 1, big({ kind: "computer", way: "once", part: 80 }));
    expect(bigRows(tc, "2025")).toMatchObject({ claim: 800, left: 0 });
    expect(markBig(tc, 1, null).businessExpenses[0]).toEqual({ id: 1, desc: "Laptop", amount: 1130, taxPaid: 130, date: "2025-05-01" });
  });
});

describe("part of your home", () => {
  const home = (more: Partial<HomeYear>): HomeYear => ({ way: "share", unit: "rooms", room: 1, home: 5, hours: 0, months: 12, costs: { rent: 10000, power: 0, insurance: 0, tax: 0, upkeep: 0, other: 0 }, otherName: "", ...more });
  it("takes the room's share, for the hours it is worked in and the months of the year", () => {
    expect(homeClaim(home({})).claim).toBe(2000); expect(homeClaim(home({ months: 6 })).claim).toBe(1000); expect(homeClaim(home({ hours: 84 })).claim).toBe(1000);
  });
  it("has the simple way by the square foot, up to 300", () => expect(homeClaim(home({ way: "simple", unit: "sqft", room: 400 })).claim).toBe(1500));
  it("says what is missing, and keeps each year apart", () => {
    expect(homeProblem(home({ room: 6 }))).toContain("bigger"); expect(homeProblem(home({}))).toBe("");
    const tc = saveHome(saveHome(null, "2025", home({})), "2026", null);
    expect(homeOf(tc, "2025")!.home).toBe(5); expect(homeOf(tc, "2026")).toBeNull();
  });
});
