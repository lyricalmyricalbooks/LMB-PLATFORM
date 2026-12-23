import { describe, expect, it } from "vitest";
import { deliveryFact, nextTile, otherBlockers, setupBoardShows, setupHead, setupNeeds, setupTiles } from "./setupCards";

const closed = { info: { name: "Juniper Goods" }, design: { showUnderConstruction: true } };
const goods = { plan: "both", publishes: "other", offer: { at: "t" } } as any;
const salon = { plan: "both", publishes: "hair", offer: { at: "t" } } as any;
const block = (id: string) => ({ id, status: "block", label: id }) as any;
const none = { books: [], orders: [], settings: closed, readiness: [block("books"), block("payments"), block("policies")] } as any;
const mug = { id: "m", title: "Speckled mug", retailPrice: 32, photos: [{ url: "https://cdn.example/mug.jpg" }] };
const ids = (doc: any, facts = none) => setupTiles(doc, facts).map((t) => t.id);

describe("Home while a shop is being set up", () => {
  it("shows only for a private shop with setup answers and no real order", () => {
    expect(setupBoardShows(goods, closed, [])).toBe(true);
    expect(setupBoardShows(null, closed, [])).toBe(false);
    expect(setupBoardShows({ ...goods, plan: "stockroom" }, closed, [])).toBe(false);
    expect(setupBoardShows({ ...goods, hiddenAt: "t" }, closed, [])).toBe(false);
    expect(setupBoardShows(goods, { design: { showUnderConstruction: false } }, [])).toBe(false);
    expect(setupBoardShows(goods, closed, [{ id: "o", paymentStatus: "paid", total: 10, createdAt: "2026-12-01T00:00:00Z" }])).toBe(false);
  });

  it("stays for an owner who brought past orders over, or paid with a practice card", () => {
    const paid = { id: "o", paymentStatus: "paid", total: 10, createdAt: "2026-12-01T00:00:00Z" };
    expect(setupBoardShows(goods, closed, [{ ...paid, source: "import" }, { ...paid, sandboxPayment: true }])).toBe(true);
  });

  it("gives each kind of shop its own cards", () => {
    expect(ids(goods)).toEqual(["website", "product", "pay", "delivery", "address"]);
    expect(ids(salon)).toEqual(["website", "service", "pay", "hours", "address"]);
    expect(ids({ ...salon, sellsProducts: true })).toHaveLength(7);
  });

  it("a card is done when the shop has the thing, and then says what it is", () => {
    const tiles = setupTiles({ ...goods, welcome: { theme: "starter-winter", at: "t" } }, { ...none, books: [mug] }, "Slow Season, Terracotta");
    expect(tiles[0]).toMatchObject({ done: true, note: "Slow Season, Terracotta" });
    expect(tiles[1]).toMatchObject({ done: true, note: "Speckled mug, $32", photo: "https://cdn.example/mug.jpg" });
    expect(tiles[2]).toMatchObject({ done: false, title: "Get paid" });
  });

  it("a draft or an example is not a product for sale", () => {
    const product = (book: any) => setupTiles(goods, { ...none, books: [book] })[1];
    expect(product({ ...mug, isExample: true })).toMatchObject({ done: false, title: "Add your first product" });
    expect(product({ ...mug, status: "draft" })).toMatchObject({ done: false, title: "Publish your product" });
  });

  it("speaks of books only in a shop that sells books", () => {
    expect(setupTiles({ ...goods, publishes: "books" }, none)[1].title).toBe("Add your first book");
    expect(setupTiles(goods, none).map((t) => t.title).join()).not.toMatch(/book/i);
  });

  it("only the cards a sale can't do without stand in the way of opening", () => {
    const needs = setupNeeds(setupTiles(goods, none), none.readiness);
    expect(needs.map((t) => t.id)).toEqual(["website", "product", "pay"]);
    expect(nextTile(setupTiles(goods, none), needs)).toBe("website");
    // The policies have no card: the window that opens the shop handles them.
    expect(otherBlockers(none.readiness).map((b) => b.id)).toEqual(["policies"]);
  });

  it("says where the owner is in one line", () => {
    const tiles = setupTiles(goods, none);
    expect(setupHead({ tiles, needs: setupNeeds(tiles, none.readiness), name: "Juniper Goods" })).toEqual({ title: "Let's get Juniper Goods open", sub: "Start anywhere. Everything saves as you go." });
    const some = tiles.map((t) => ({ ...t, done: t.id === "website" || t.id === "product" }));
    expect(setupHead({ tiles: some, needs: [some[2]], name: "Juniper Goods", just: "product" })).toEqual({ title: "Your first product is in. What's next?", sub: "One more thing before you can open." });
    expect(setupHead({ tiles: some, needs: [], name: "Juniper Goods" }).title).toBe("Juniper Goods is ready to open");
  });

  it("names the cheapest price at home and where delivery becomes free", () => {
    expect(deliveryFact([{ zones: [{ rates: [{ base: 9, freeOver: 75 }, { base: 12 }] }] }])).toBe("From $9, free over $75");
    expect(deliveryFact([{ zones: [{ rates: [{ base: 0 }] }] }])).toBe("Free delivery");
    expect(deliveryFact([])).toBe("Your prices are set");
  });
});
