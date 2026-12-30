import { afterEach, describe, expect, it, vi } from "vitest";
import { searchFigures, searchSalesSample, searchSample } from "../../adminFixture/searchSample";
import { homeWords, searchCheck } from "../../shared/searchCheck";
import { searchedRange } from "../../shared/searchedPages";
import { adminApi } from "./api";
import { deskRows } from "./searchOrder";
import { asksByName, competing, googleSales, newPeople, ordersSince } from "./searchSales";

const now = Date.parse("2026-12-29T17:00:00Z"), shop: any = searchSample(false), orders: any[] = searchSalesSample(now);
const check = searchCheck(shop.books, shop.pages, { siteName: "Harbour Clay", home: homeWords(shop.settings), places: { collections: shop.settings.collections.map((c: any) => ({ ...c, slug: c.name.toLowerCase().replace(/ /g, "-") })), services: shop.services, events: shop.events } });
const rows = deskRows(check.every, null, shop, new Map());
afterEach(() => vi.restoreAllMocks());

describe("Is it working?", () => {
  it("adds up what people from Google bought, by the page they landed on", () => {
    const sales = googleSales(orders, rows, shop, 28, now);
    expect(sales.pages.slice(0, 3).map((p) => [p.name, p.orders, p.sold])).toEqual([["Moss mug", 9, 432], ["Speckled plates", 4, 388], ["Nesting bowls, set of three", 3, 285]]);
    // The ad and the older order stay out; a page that is gone comes last, whatever it sold.
    expect(sales.pages[sales.pages.length - 1]).toMatchObject({ key: "", name: "Other pages", orders: 1, sold: 21 });
    expect(sales.sold).toBe(sales.pages.reduce((n, p) => n + p.sold, 0));
    expect(sales.orders).toBe(21);
  });
  it("counts only real, paid orders, less what was given back", () => {
    const one = { ...orders[0], total: 50 };
    const of = (o: any) => googleSales([o], rows, shop, 28, now);
    expect(of({ ...one, paymentStatus: "unpaid" }).orders).toBe(0);
    expect(of({ ...one, isTest: true }).orders).toBe(0);
    expect(of({ ...one, acquisition: JSON.stringify({ source: "instagram", medium: "social", landingPage: "/books/moss-mug" }) }).orders).toBe(0);
    expect(of({ ...one, acquisition: undefined }).orders).toBe(0);
    expect(of({ ...one, refundedAmount: 20 }).sold).toBeLessThanOrEqual(50);
  });
  it("reads orders only as far back as the period", async () => {
    const page = (from: number) => Array.from({ length: 500 }, (_, i) => ({ id: `${from}-${i}`, createdAt: new Date(now - (from + i / 100) * 86_400_000).toISOString(), _lastDoc: from + 1 }));
    const read = vi.spyOn(adminApi, "getOrders").mockImplementation(async (_n?: any, last?: any) => page(last ? 26 : 1) as any);
    expect(await ordersSince(28, now)).toHaveLength(1000);
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("tells people who knew the shop's name from new ones", () => {
    for (const words of ["harbour clay", "harbourclay mugs", "Harbour Clay halifax"]) expect(asksByName(words, "Harbour Clay")).toBe(true);
    for (const words of ["harbour view", "clay pots", ""]) expect(asksByName(words, "Harbour Clay")).toBe(false);
    const report: any = searchFigures(searchedRange(28, now)), people = newPeople(report, "Harbour Clay")!;
    expect(people.byName).toBe(61);
    expect(people.nameWords).toEqual(["harbour clay"]);
    expect(people.freshWords[0]).toBe("handmade stoneware mug");
    expect(people.more).toBeGreaterThan(0);
    expect(newPeople({ queries: [], queriesBefore: [] }, "Harbour Clay")).toBeNull();
    expect(newPeople({ queries: report.queries }, "Harbour Clay")!.more).toBeNull();
  });
  it("marks a search only when no page is clearly ahead", () => {
    const report: any = searchFigures(searchedRange(28, now)), found = competing(report, rows, shop, "Harbour Clay");
    expect([...found.keys()]).toEqual(["handmade stoneware mug"]);
    expect(found.get("handmade stoneware mug")!.map((r) => [r.row.item.title, r.seen])).toEqual([["Moss mug", 240], ["How a mug is made", 190]]);
    report.pageWords = report.pageWords.map((p: any) => (p.page.includes("moss-mug") ? { ...p, impressions: 900 } : p));
    expect(competing(report, rows, shop, "Harbour Clay").size).toBe(0);
  });
});
