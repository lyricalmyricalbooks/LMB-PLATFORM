import { beforeEach, describe, expect, it, vi } from "vitest";

const shop = vi.hoisted(() => ({ books: [] as any[], daily: [] as any[], reviews: [] as any[], ways: {} as Record<string, boolean>, checks: [] as any[] }));
vi.mock("../ordersCache", () => ({ getOrdersCached: async () => [], invalidateOrders: () => {} }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: { byIds: async (ids: string[]) => shop.reviews.filter((r) => ids.includes(r.id)) } }));
vi.mock("../launchCheck", () => ({ readLaunchReadiness: async () => shop.checks }));
vi.mock("../api", () => ({ adminApi: {
  getSettings: async () => ({ design: { showUnderConstruction: true } }), getAllBooks: async () => shop.books, getDailyAnalyticsBetween: async () => shop.daily,
  getFirstWeek: async () => ({ ways: shop.ways }), updateFirstWeek: async (c: any) => { shop.ways = { ...shop.ways, ...c.ways }; },
} }));

import { showGaps, showLeft, showReviews, showVisitors, switchWay } from "./showShop";

const rows = async (f: { check: (a: any) => Promise<any> }, args: any) => (await f.check(args)).rows as [string, string][];
beforeEach(() => {
  shop.books = [
    { id: "a", title: "Winter Light", kind: "book", status: "published", retailPrice: 20, isbn: "9781234567897", description: "Poems.", weight: "300 g" },
    { id: "b", title: "Night Walks", kind: "book", status: "draft", retailPrice: 12 }, { id: "m", title: "Mug", kind: "home", status: "published", retailPrice: 16, description: "A mug." },
    { id: "old", title: "Gone", kind: "book", status: "archived" },
  ];
  shop.ways = {};
});

describe("the shop as a whole, in the owner's browser", () => {
  it("names the books with no ISBN, and never a mug or something archived", async () => {
    expect(await rows(showGaps, { what: "isbn" })).toEqual([["Night Walks", "A draft"]]);
    expect((await rows(showGaps, { what: "description" })).map(([name]) => name)).toEqual(["Night Walks"]);
    expect((await rows(showGaps, { what: "weight" })).map(([name]) => name)).toEqual(["Mug", "Night Walks"]);
    expect(await rows(showGaps, { what: "price" })).toEqual([["Checked", "All 3 products have one"]]);
    const all = await rows(showGaps, { what: "anything" });
    expect(all[0][0]).toBe("Winter Light"); expect(all[0][1]).toContain("photo");
  });
  it("counts visitors, or says none were counted", async () => {
    shop.daily = [];
    expect(await rows(showVisitors, { period: "30d" })).toEqual([["Visitors", "None counted yet"]]);
    const date = new Date().toISOString().slice(0, 10);
    shop.daily = [{ id: date, date, visits: 12, pageViews: 30, sources: { instagram: 8, direct: 4 }, devices: { mobile: 9, desktop: 3 } }];
    const seen = Object.fromEntries(await rows(showVisitors, { period: "30d" }));
    expect(seen.Visitors).toBe("12"); expect(seen["Came from"]).toContain("Instagram: 8"); expect(seen["Used a"]).toContain("Phone: 9");
  });
  it("says what must be done before opening, then what can wait", async () => {
    shop.checks = [{ label: "Payments are live", detail: "", status: "ok" }, { label: "Try a practice order", detail: "Buy one item.", status: "warn" }, { label: "Add shipping", detail: "No prices yet.", status: "block" }];
    expect(await rows(showLeft, {})).toEqual([["Your shop", "Not open yet. 1 thing to do first"], ["Add shipping", "No prices yet."], ["Try a practice order (can wait)", "Buy one item."]]);
    shop.checks = []; expect((await rows(showLeft, {}))[0][1]).toContain("Ready to open");
  });
  it("shows reviews as they were written, with what they are about", async () => {
    shop.reviews = [{ id: "r1", bookId: "m", rating: 5, authorName: "Ada", body: "Lovely.", status: "approved" }, { id: "r2", bookId: "a", rating: 2, body: "Torn.", status: "pending" }];
    expect(await rows(showReviews, { reviews: ["r2", "r1"] })).toEqual([["Someone, 2 ★, waiting for you", "Winter Light\nTorn."], ["Ada, 5 ★", "Mug\nLovely."]]);
  });
  it("switches a way to sell on and back off", async () => {
    expect((await switchWay.check({ way: "events", on: true }) as any).yes).toBe("Switch it on");
    await switchWay.run({ way: "events", on: true }, "c"); expect(shop.ways.events).toBe(true);
    expect(await switchWay.check({ way: "events", on: true })).toEqual({ stop: "Events & tickets: that's how it is already." });
    await switchWay.undo!({ way: "events", on: true }, "c"); expect(shop.ways.events).toBe(false);
  });
});
