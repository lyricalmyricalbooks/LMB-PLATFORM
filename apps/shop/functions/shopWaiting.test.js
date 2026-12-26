// What the helper speaks up about first. Made-up shop, plain rules, no AI.
import { beforeEach, describe, expect, it } from "vitest";
import { createShopNotices } from "./shopNotices.js";
import { waiting } from "./shopWaiting.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const NOW = new Date("2026-12-25T15:00:00Z"), at = NOW.getTime();
const on = (days) => new Date(at + days * 86400000).toISOString();
const book = (title, over = {}) => ({ title, status: "published", retailPrice: 20, description: "Words.", metaDescription: "Words.", createdAt: on(-5), ...over });
const order = (id, over = {}) => ({ id, orderId: `LM-${id}`, paymentStatus: "paid", createdAt: on(-1), customer: { name: "Ada Lovelace", email: "ada@example.com" }, items: [], ...over });
const ids = (read) => waiting(read, at).map((i) => i.id);
beforeEach(resetClock);

describe("what is waiting on the owner", () => {
  it("puts the bank first, soonest day first, and stops once it's answered or too late", () => {
    const asked = (id, days, over = {}) => order(id, { disputeStatus: "needs_response", disputeDueAt: on(days), ...over });
    const items = waiting({ orders: [asked("a", 6), asked("b", 1), asked("late", -2), asked("sent", 3, { disputeStatus: "under_review" }), asked("test", 3, { isTest: true })] }, at);
    expect(items.map((i) => i.id)).toEqual(["bank-b", "bank-a"]);
    expect(items[0]).toMatchObject({ title: "Answer the bank tomorrow", why: "A payment on order LM-b is in question. The last day to answer is December 26.", tab: "orders/b" });
    expect(waiting({ orders: [order("c", { disputeStatus: "warning_needs_response" })] }, at)[0].title).toBe("A bank is waiting for your answer");
  });
  it("counts refused repeat cards, returns, cancellations and shops asking, and names nobody", () => {
    const read = {
      orders: [order("r", { customerRequest: { type: "return", status: "open", message: "It broke", createdAt: on(-1) } }), order("ok", { customerRequest: { type: "return", status: "open" }, returnProgress: { state: "approved" } }), order("x", { customerRequest: { type: "cancel", status: "open", createdAt: on(0) } })],
      repeats: [{ state: "active", email: "bo@example.com", problem: { kind: "card", at: on(-1) } }, { state: "active", problem: { kind: "stock", at: on(-1) } }, { state: "paused", problem: { kind: "card" } }],
      trade: [{ id: "corner@example.com", name: "Corner Store", note: "Hello", status: "asked", createdAt: on(-2) }],
    };
    const items = waiting(read, at);
    expect(items.map((i) => i.title)).toEqual(["1 person asks to cancel an order", "1 repeat delivery stopped by a refused card", "1 return waiting for your answer", "1 shop asks for trade prices"]);
    expect(JSON.stringify(items)).not.toMatch(/Ada|example\.com|Corner|broke|Hello|undefined/);
    // "Not now" hides what was there; a new one brings the line back.
    read.trade.push({ status: "asked", createdAt: on(0) });
    expect(waiting(read, at).at(-1).id).not.toBe(items.at(-1).id);
  });
  it("warns of a launch with nothing to sell, and of a sale ending tomorrow", () => {
    const soon = { comingSoon: true, launchAt: on(3), trackInventory: true };
    const read = { books: [book("Blue Mug", { id: "mug", ...soon, stockLevel: 0 }), book("Has some", { id: "h", ...soon, variants: [{ id: "s", stockLevel: 0 }, { id: "l", stockLevel: 4 }] }), book("Far off", { id: "f", ...soon, launchAt: on(20), stockLevel: 0 }), book("Uncounted", { id: "u", ...soon, trackInventory: false }),
      book("Tea towel", { id: "t", isOnSale: true, salePrice: 10, saleEndsAt: "2026-12-26" }), book("Later", { id: "z", isOnSale: true, salePrice: 10, saleEndsAt: "2026-12-30" })] };
    const items = waiting(read, at);
    expect(items.map((i) => i.title)).toEqual(["Blue Mug goes on sale in 3 days, with none in stock", "The sale on Tea towel ends tomorrow"]);
    expect(items.map((i) => i.tab)).toEqual(["products/mug", "products/t"]);
  });
  it("says what people wait for and what they searched for in vain, from two people and three searches up", () => {
    const people = (bookId, n) => Array.from({ length: n }, () => ({ bookId, status: "waiting", email: "x@example.com" }));
    const read = { books: [book("Bowl", { id: "bowl" }), book("Cup", { id: "cup" }), book("Soon", { id: "soon", comingSoon: true })], waiting: [...people("cup", 2), ...people("bowl", 5), ...people("soon", 9), ...people("gone", 9)],
      days: [{ date: "2026-12-21", noResults: { teapot: 2, lamp: 1 } }, { date: "2026-12-24", noResults: { teapot: 3 } }] };
    const items = waiting(read, at);
    expect(items[0]).toMatchObject({ id: "wanted-bowl", title: "5 people are waiting for Bowl" }); expect(items[0].why).toContain("Cup (2)");
    expect(items[1]).toMatchObject({ id: "no-results-2026-12-21", why: "“teapot” 5 times this week." });
  });
  it("says nothing in a quiet shop", () => { expect(ids({ books: [book("Mug", { id: "m" })], orders: [order("a")] })).toEqual([]); });
  it("comes before the rest of the morning list, and one list that can't be read doesn't stop the others", async () => {
    const db = fakeDb({ "books/mug": book("Mug", { trackInventory: true, stockLevel: 1 }), "orders/a": order("a", { createdAt: on(-9), disputeStatus: "needs_response", disputeDueAt: on(2) }), "stockists/corner@example.com": { name: "Corner", status: "asked", createdAt: on(-1) }, "analytics/2026-12-24": { date: "2026-12-24", noResults: { teapot: 4 } } });
    const real = db.collection.bind(db); db.collection = (name) => { if (name === "repeats") return { where: () => ({ limit: () => ({ get: async () => { throw new Error("down"); } }) }) }; return real(name); };
    const list = (await createShopNotices({ db, now: () => NOW }).list()).map((i) => i.id);
    expect(list[0]).toBe("bank-a"); expect(list[1]).toMatch(/^trade-/); expect(list.indexOf("late-orders")).toBeLessThan(list.findIndex((i) => i.startsWith("no-results"))); expect(list).toContain("restock");
  });

  it("alerts on sold-out featured products and ending-soon scheduled cards on the link page", async () => {
    const books = [
      book("Blue Mug", { id: "mug", slug: "blue-mug", trackInventory: true, stockLevel: 0 }),
      book("Stone Bowl", { id: "bowl", slug: "stone-bowl", trackInventory: true, stockLevel: 0 }),
      book("In Stock Cup", { id: "cup", slug: "cup", trackInventory: true, stockLevel: 5 }),
    ];
    const settings = {
      linkPage: {
        on: true,
        layout: "list",
        cards: [
          { id: "top-1", kind: "top", to: "/products/blue-mug" },
          { id: "products-1", kind: "products", items: ["bowl", "cup"] },
          { id: "link-1", kind: "link", title: "Holiday Pop-up", to: "/events", until: "2026-12-27" },
          { id: "link-2", kind: "link", title: "Far off", to: "/about", until: "2027-01-20" },
        ],
      },
    };
    const items = waiting({ books, settings }, at);
    expect(items.find((i) => i.id.startsWith("link-sold-out-"))).toMatchObject({
      title: "2 products on your link page are sold out",
      tab: "linkPage",
      later: true,
    });
    expect(items.find((i) => i.id === "link-card-ends-2026-12-27")).toMatchObject({
      title: "A card on your link page ends in 2 days",
      why: "“Holiday Pop-up” comes off on December 27.",
      tab: "linkPage",
      later: true,
    });

    // Quiet when link page is off, feature is disabled, or cards are hidden
    expect(waiting({ books, settings: { linkPage: { ...settings.linkPage, on: false } } }, at)).toEqual([]);
    expect(waiting({ books, settings: { ...settings, featuresOff: ["linkpage"] } }, at)).toEqual([]);
    expect(waiting({ books, settings: { linkPage: { on: true, cards: settings.linkPage.cards.map((c) => ({ ...c, off: true })) } } }, at)).toEqual([]);

    // End-to-end through createShopNotices().list()
    const db = fakeDb({
      "books/mug": books[0],
      "settings/website": { linkPage: { on: true, cards: [{ id: "top-1", kind: "top", to: "/products/blue-mug" }, { id: "link-1", kind: "link", title: "Pop-up", to: "/events", until: "2026-12-26" }] } },
    });
    const list = await createShopNotices({ db, now: () => NOW }).list();
    expect(list.some((i) => i.id === "link-sold-out-mug")).toBe(true);
    expect(list.some((i) => i.id === "link-card-ends-2026-12-26")).toBe(true);
  });
});
