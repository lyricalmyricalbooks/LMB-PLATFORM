// Selling on eBay, the shop's side: a sale becomes one order and takes the stock once however often it is read, a
// cancellation puts it back, tracking goes out, and a closed account's name goes. A pretend platform; nothing is sent.
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { marketplaceActions } = require("./marketplaceLink.js");
const { whyNot, linesOf, listingOf, filledIn, gtinOf } = require("./marketplaceCatalog.js");
const { refundPlan } = require("./partialRefund.js");
const { labelProblem } = require("./fulfillmentGuard.js");

const NOW = Date.parse("2026-12-24T20:00:00.000Z");
const BOOKS = {
  "books/mug": { title: "Blue mug", kind: "other", slug: "mug", status: "published", retailPrice: 25, trackInventory: true, stockLevel: 5, weight: "400 g", photos: [{ url: "/mug.jpg" }], description: "A **mug**." },
  "books/shirt": { title: "Shirt", kind: "clothing", slug: "shirt", status: "published", trackInventory: true, stockLevel: 6, photos: [{ url: "https://img.example/shirt.jpg" }, { url: "https://img.example/red.jpg", choice: "Red" }],
    variants: [{ id: "r", name: "Red", price: "30", stock: 2, options: { Colour: "Red" } }, { id: "b", name: "Blue", price: "30", stock: 4, options: { Colour: "Blue" } }, { id: "x", name: "Gone", notMade: true, price: "30", stock: 9 }] },
  "books/set": { title: "Mug set", kind: "other", slug: "set", status: "published", retailPrice: 45, bundleItems: [{ bookId: "mug", quantity: 2 }], photos: [{ url: "https://img.example/set.jpg" }] },
};
const SALE = {
  id: "12-34567-89012", status: "paid", createdAt: "2026-12-24T19:50:00.000Z", changedAt: "2026-12-24T19:51:00.000Z", paidAt: "2026-12-24T19:50:30.000Z", shipBy: "2026-12-29T00:00:00.000Z", sent: false,
  currency: "CAD", subtotal: 56, discount: 0, shipping: 12, tax: 0, collectedTax: 7.28, total: 68, fee: 8.9, refunded: 0, buyer: "a".repeat(64),
  shipTo: { name: "Dana Buyer", phone: "555", line1: "1 Main St", line2: "", city: "Halifax", region: "NS", postalCode: "B3H 1A1", country: "CA" },
  lines: [{ lineId: "900", title: "Blue mug", quantity: 2, price: 28, productId: "mug", variantId: "" }],
};

function make({ seed = {}, answers = {} } = {}) {
  const db = makeDb({ ...structuredClone(BOOKS), ...seed });
  const calls = [];
  const at = { now: NOW, orders: [], listed: ["mug"], erase: [], down: false, ...answers };
  const actions = marketplaceActions({
    url: "https://platform.example/api/marketplaces", shopId: () => "moth-press", serviceKey: () => "key-1", db, siteUrl: () => "https://moth-press.web.app", now: () => at.now,
    requireAdmin: async (req, res) => (req.admin ? {} : (res.status(403).json({ error: "no" }), null)), shopFrom: async () => ({ zip: "M5V 1A1", city: "", state: "" }), shopName: async () => "Moth Press", weightOf: () => 400,
    fetch: async (to, init) => {
      const { op, args } = JSON.parse(init.body);
      calls.push({ op, args, headers: init.headers });
      if (at.down || (op === "market.ship" && at.shipDown)) return { ok: false, status: 502, json: async () => ({ error: { code: "no_answer", message: "eBay didn't answer. Try again in a few minutes." } }) };
      const answer = { "market.orders": () => ({ orders: at.orders, ...(at.mark ? { mark: at.mark } : {}), until: new Date(at.now - 300_000).toISOString(), listed: at.listed.map(productId => ({ productId })), erase: at.erase }), "market.sync": () => { const left = at.left || []; at.left = null; return { updated: args.products.length - left.length, problems: [], left }; }, "market.ship": () => ({ told: true }), "market.list": () => ({ listing: { productId: args.productId, state: "on" } }), "market.status": () => ({ enabled: true, places: [{ place: "ebay", name: "eBay" }], listings: [] }), "market.suggest": () => at.suggest || ({ categories: [{ id: "1", name: "Mugs", path: "Home" }], categoryId: "1", asks: [{ name: "Brand", own: true, values: [] }, { name: "Material", own: true, values: ["Ceramic"] }] }) }[op]();
      return { ok: true, status: 200, json: async () => answer };
    },
  });
  const run = async (body, admin = true) => {
    const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(v) { this.body = v; return this; } };
    await actions.handleMarketplaces({ body: { action: "marketplaces", ...body }, admin }, res);
    return res;
  };
  return { ...actions, db, calls, at, run, doc: path => db.store.get(path), of: op => calls.filter(c => c.op === op) };
}
const LISTED = { "marketplaces/ebay": { since: "2026-12-24T19:00:00.000Z", listed: { mug: [] }, markup: 12, syncAt: "2026-12-24T19:59:00.000Z" } };
const ID = "orders/EBAY-12-34567-89012";

describe("a sale on eBay", () => {
  test("becomes one paid order and takes its copies once, however often it is read", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [SALE] } });
    expect(await shop.look()).toEqual({ orders: 1 });
    expect(await shop.look()).toEqual({ orders: 0 });
    const order = shop.doc(ID);
    expect(order).toMatchObject({ source: "ebay", paymentStatus: "paid", status: "open", paymentMethod: "eBay", total: 68, tax: 0, fee: 890, checkoutCurrency: "CAD", customer: { name: "Dana Buyer", email: "", address: { city: "Halifax", country: "Canada" } } });
    expect(order.items).toMatchObject([{ id: "mug", variantId: null, quantity: 2, price: 28, weightGrams: 400 }]);
    expect(order.marketplace).toMatchObject({ place: "ebay", orderId: SALE.id, collectedTax: 7.28, lines: [{ lineId: "900", quantity: 2 }] });
    expect(shop.doc("books/mug").stockLevel).toBe(3);
    // eBay's own count moved with the sale, so the new count goes back even though it could read the same.
    expect(shop.of("market.sync")[0].args.products).toEqual([{ productId: "mug", again: true, lines: [{ variantId: "", price: 28, quantity: 3 }] }]);
    expect(shop.of("market.orders")[1].args.since).toBe("2026-12-24T19:55:00.000Z");
    // The address was checked there: nothing but packing stands between the order and its label.
    expect(labelProblem(order, shop.doc("order-operations/EBAY-12-34567-89012"))).toMatch(/packing/);
    expect(() => refundPlan(order, null)).toThrow(/refund it there/);
  });

  test("more sold than are left is flagged, and the owner's own eBay things in the same order come along", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [{ ...SALE, lines: [{ ...SALE.lines[0], quantity: 9 }, { lineId: "901", title: "Old poster", quantity: 1, price: 5 }] }] } });
    await shop.look();
    expect(shop.doc(ID)).toMatchObject({ oversold: true, items: [{ id: "mug" }, { id: "ebay-901", title: "Old poster" }] });
    expect(shop.doc("books/mug").stockLevel).toBe(0);
  });

  test("cancelled there: refunded here and the copies come back once; one never seen makes no order", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [SALE] } });
    await shop.look();
    shop.at.orders = [{ ...SALE, status: "cancelled", refunded: 68, fee: 0 }, { ...SALE, id: "99-1", status: "cancelled" }];
    await shop.look();
    await shop.look();
    expect(shop.doc(ID)).toMatchObject({ paymentStatus: "refunded", status: "cancelled", refundedAmountMinor: 6800, fee: 0, refund: { provider: "ebay" } });
    expect(shop.doc("books/mug").stockLevel).toBe(5);
    expect(shop.doc("orders/EBAY-99-1")).toBe(undefined);
  });

  test("a part refund lowers what was earned and moves no stock", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [SALE] } });
    await shop.look();
    shop.at.orders = [{ ...SALE, refunded: 10 }];
    await shop.look();
    expect(shop.doc(ID)).toMatchObject({ paymentStatus: "paid", partiallyRefunded: true, refundedAmountMinor: 1000 });
    expect(shop.doc("books/mug").stockLevel).toBe(3);
  });

  test("an order that can't be saved is read again: the place in time doesn't move", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [{ ...SALE, currency: "GBP" }] } });
    await shop.look();
    expect(shop.doc("marketplaces/ebay")).toMatchObject({ since: "2026-12-24T19:00:00.000Z", problem: expect.stringMatching(/keep trying/) });
  });

  test("a closed account's name and address go once its parcel left, and the platform is told", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [SALE] } });
    await shop.look();
    Object.assign(shop.at, { orders: [], erase: [SALE.buyer] });
    await shop.look();
    expect(shop.doc(ID).customer.name).toBe("Dana Buyer");
    await shop.db.collection("orders").doc("EBAY-12-34567-89012").update({ fulfillmentStatus: "shipped", status: "completed" });
    await shop.look();
    expect(shop.doc(ID).customer).toMatchObject({ name: "eBay buyer", address: { street: "", state: "NS", country: "Canada" } });
    await shop.look();
    expect(shop.of("market.orders").at(-1).args.erased).toEqual([SALE.buyer]);
  });
});

describe("sending it", () => {
  const shipped = { fulfillmentStatus: "shipped", status: "completed", trackingCarrier: "Canada Post", trackingNumber: "123", shippedAt: "2026-12-24T20:10:00.000Z" };
  test("a parcel at a time, then the rest, each told once", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [SALE] } });
    await shop.look();
    const ref = shop.db.collection("orders").doc("EBAY-12-34567-89012");
    const step = async change => { const before = shop.doc(ID); await ref.update(change); await shop.orderChanged("EBAY-12-34567-89012", before, shop.doc(ID)); };
    await step({ partShipments: [{ id: "p1", lines: [{ line: 0, quantity: 1 }], trackingCarrier: "UPS", trackingNumber: "1Z", shippedAt: "2026-12-24T20:05:00.000Z" }] });
    await step(shipped);
    await step({ note: "x" });
    expect(shop.of("market.ship").map(c => [c.args.lines, c.args.tracking])).toEqual([[[{ lineId: "900", quantity: 1 }], "1Z"], [[{ lineId: "900", quantity: 1 }], "123"]]);
    expect(shop.doc(ID).marketplace.toldAt).toBeTruthy();
  });
  test("when eBay doesn't answer, the next look tells it", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [SALE], shipDown: true } });
    await shop.look();
    const before = shop.doc(ID);
    await shop.db.collection("orders").doc("EBAY-12-34567-89012").update(shipped);
    await shop.orderChanged("EBAY-12-34567-89012", before, shop.doc(ID));
    expect(shop.doc(ID).marketplace.tellProblem).toMatch(/didn't answer/);
    Object.assign(shop.at, { orders: [], shipDown: false });
    await shop.look();
    expect(shop.doc(ID).marketplace).toMatchObject({ tellProblem: null, toldAt: expect.any(String) });
    expect(shop.doc("marketplaces/ebay").untold).toEqual({});
  });
  test("marked as sent on eBay: shipped here too, and eBay isn't told its own news", async () => {
    const shop = make({ seed: LISTED, answers: { orders: [SALE] } });
    await shop.look();
    const before = shop.doc(ID);
    shop.at.orders = [{ ...SALE, sent: true }];
    await shop.look();
    await shop.orderChanged("EBAY-12-34567-89012", before, shop.doc(ID));
    expect(shop.doc(ID)).toMatchObject({ fulfillmentStatus: "shipped", status: "completed" });
    expect(shop.of("market.ship")).toEqual([]);
  });
});

describe("stock and prices going out", () => {
  test("a website sale reaches eBay at once, also for the sets it is in; a change of words doesn't", async () => {
    const shop = make({ seed: { "marketplaces/ebay": { ...LISTED["marketplaces/ebay"], listed: { mug: [], set: ["mug"], shirt: [] } } } });
    const before = shop.doc("books/mug");
    await shop.db.collection("books").doc("mug").update({ stockLevel: 3 });
    await shop.bookChanged("mug", before, shop.doc("books/mug"));
    expect(shop.of("market.sync")[0].args.products).toEqual([{ productId: "mug", lines: [{ variantId: "", price: 28, quantity: 3 }] }, { productId: "set", lines: [{ variantId: "", price: 50.4, quantity: 1 }] }]);
    await shop.bookChanged("mug", shop.doc("books/mug"), { ...shop.doc("books/mug"), description: "New words" });
    await shop.bookChanged("mug", shop.doc("books/mug"), undefined);
    expect(shop.of("market.sync").length).toBe(2);
  });
  test("a product taken off the website has nothing left to sell there", async () => {
    const shop = make({ seed: LISTED });
    await shop.db.collection("books").doc("mug").update({ status: "draft" });
    await shop.bookChanged("mug", BOOKS["books/mug"], shop.doc("books/mug"));
    expect(shop.of("market.sync")[0].args.products[0].lines).toEqual([]);
  });
  test("a shop that never listed anything asks for nothing; one with no service address does nothing", async () => {
    const shop = make({ answers: { orders: [SALE] } });
    await shop.look();
    await shop.bookChanged("mug", { stockLevel: 1 }, { stockLevel: 2 });
    expect(shop.calls).toEqual([]);
  });
});

describe("the owner's steps", () => {
  test("only an admin; listing sends the shop's own price, photos, address and copies, never the browser's", async () => {
    const shop = make();
    expect((await shop.run({ step: "status" }, false)).statusCode).toBe(403);
    await shop.run({ step: "markup", place: "ebay", percent: 12 });
    const res = await shop.run({ step: "list", place: "ebay", productId: "mug", condition: "new", categoryId: "1", details: { Brand: ["Moth"] }, lines: [{ price: 1 }], title: "Hacked" });
    expect(res.statusCode).toBe(200);
    expect(shop.of("market.list")[0].args).toMatchObject({ title: "Blue mug", description: "A mug.", photos: ["https://moth-press.web.app/mug.jpg"], country: "CA", from: { postalCode: "M5V 1A1" }, lines: [{ price: 28, quantity: 5 }], details: { Brand: ["Moth"] } });
    expect(shop.doc("marketplaces/ebay")).toMatchObject({ markup: 12, listed: { mug: [] }, since: "2026-12-24T19:00:00.000Z" });
  });
  test("prepare fills in what the shop knows; an uplift outside its limits is refused", async () => {
    const shop = make();
    const { body } = await shop.run({ step: "prepare", place: "ebay", productId: "mug" });
    expect(body).toMatchObject({ categoryId: "1", asks: [{ name: "Brand", value: "Moth Press" }, { name: "Material", value: "" }], lines: [{ price: 25, quantity: 5 }] });
    expect((await shop.run({ step: "markup", place: "ebay", percent: 900 })).statusCode).toBe(400);
    expect((await shop.run({ step: "list", place: "nowhere", productId: "mug" })).statusCode).toBe(400);
  });
});

describe("what a listing says", () => {
  const book = extra => ({ id: "x", title: "X", kind: "other", status: "published", retailPrice: 10, ...extra });
  test("what can't be sold there says why", () => {
    expect(whyNot(book({}))).toBe("");
    expect(whyNot(book({ productType: "giftCard" }))).toMatch(/Gift cards/);
    expect(whyNot(book({ preorder: true }))).toMatch(/pre-order/);
    expect(whyNot(book({ digital: true }))).toMatch(/download/);
    expect(whyNot(book({ status: "draft" }))).toMatch(/website/);
    expect(whyNot(book({ retailPrice: 0 }))).toMatch(/price/);
    expect(whyNot(undefined)).toMatch(/any more/);
  });
  test("choices keep their options and photo, uncounted copies go out ten at a time, and the uplift is on top", () => {
    const shirt = { ...BOOKS["books/shirt"], id: "shirt" };
    expect(linesOf(shirt, { markup: 10 })).toMatchObject([{ variantId: "r", price: 33, quantity: 2, options: { Colour: "Red" }, photo: "https://img.example/red.jpg" }, { variantId: "b", quantity: 4 }]);
    expect(linesOf(book({}))[0].quantity).toBe(10);
    expect(listingOf(shirt).photos.length).toBe(2);
  });
  test("a book's own facts are filled in; what each choice says itself isn't asked", () => {
    const novel = { id: "n", title: "The Hound", subtitle: "Ian W & Ana P", language: "fr", isbn: "978-0-306-40615-7", publishDate: "2024-05-01", status: "published", retailPrice: 20 };
    const asks = ["Book Title", "Author", "Language", "Publication Year", "Topic"].map(name => ({ name, own: true, values: name === "Language" ? ["English", "French"] : [] }));
    expect(filledIn(asks, novel).map(a => a.value)).toEqual(["The Hound", "Ian W", "French", "2024", ""]);
    expect(linesOf(novel)[0].gtin).toBe("9780306406157");
    expect(filledIn([{ name: "Colour", own: true, values: [] }], BOOKS["books/shirt"])).toEqual([]);
    expect(gtinOf("123")).toBe("");
  });
});

describe("looking for a category", () => {
  test("asks with the product's own name, or with the owner's words when they typed some", async () => {
    const shop = make({ seed: LISTED });
    expect((await shop.run({ step: "prepare", place: "ebay", productId: "mug" })).statusCode).toBe(200);
    expect((await shop.run({ step: "prepare", place: "ebay", productId: "mug", words: "  enamel camping cup " })).statusCode).toBe(200);
    expect(shop.of("market.suggest").map((c) => c.args.words)).toEqual(["Blue mug", "enamel camping cup"]);
  });
});

describe("Amazon", () => {
  const ON_AMAZON = { "marketplaces/amazon": { since: "2026-12-24T19:00:00.000Z", listed: { mug: [] }, markup: 0, syncAt: "2026-12-24T19:59:00.000Z" } };
  const SOLD = { ...SALE, id: "701-1234567-1234567", fee: null, buyer: null };
  const AID = "orders/AMAZON-701-1234567-1234567";
  const DAY = 86_400_000;

  test("the owner picks a page for each choice, and only pages, prices and copies are sent", async () => {
    const shop = make();
    const suggest = { lines: [{ variantId: "r", page: "B0REDSHIRT", sure: true, pages: [{ page: "B0REDSHIRT", title: "Shirt, red" }] }], closed: {}, addLink: "https://central.example" };
    shop.at.suggest = suggest;
    const { body } = await shop.run({ step: "prepare", place: "amazon", productId: "shirt", pages: { r: "B0REDSHIRT" } });
    expect(body).toMatchObject({ byPage: true, addLink: "https://central.example", choices: [{ variantId: "r", page: "B0REDSHIRT", sure: true, price: 30 }, { variantId: "b", page: "", sure: false, pages: [] }] });
    expect(shop.of("market.suggest")[0].args.lines[0]).toEqual({ variantId: "r", name: "Red", gtin: "", page: "B0REDSHIRT" });
    await shop.run({ step: "prepare", place: "amazon", productId: "shirt", variantId: "b", words: "blue shirt" });
    expect(shop.of("market.suggest")[1].args).toMatchObject({ words: "blue shirt", lines: [{ variantId: "b" }] });
    await shop.run({ step: "list", place: "amazon", productId: "shirt", condition: "new", pages: { r: "B0REDSHIRT" } });
    const { args } = shop.of("market.list")[0];
    expect(args.lines).toEqual([{ variantId: "r", name: "Red", price: 30, quantity: 2, page: "B0REDSHIRT" }, { variantId: "b", name: "Blue", price: 30, quantity: 4, page: "" }]);
    expect(args).not.toHaveProperty("photos");
  });

  test("a fee Amazon hasn't told yet stays open, then lands once, and never goes back to nothing", async () => {
    const shop = make({ seed: ON_AMAZON, answers: { orders: [SOLD], mark: { at: "a", seen: ["1"] } } });
    await shop.look();
    expect(shop.doc(AID)).toMatchObject({ source: "amazon", paymentMethod: "Amazon", fee: null, marketplace: { fee: null } });
    expect(shop.doc("marketplaces/amazon").mark).toEqual({ at: "a", seen: ["1"] });
    shop.at.orders = [{ ...SOLD, fee: 9.78 }];
    await shop.look();
    expect(shop.of("market.orders")[1].args.mark).toEqual({ at: "a", seen: ["1"] });
    expect(shop.doc(AID)).toMatchObject({ fee: 978, marketplace: { fee: 9.78 } });
    shop.at.orders = [SOLD];
    await shop.look();
    expect(shop.doc(AID).fee).toBe(978);
  });

  test("a cancelled order that comes back empty is refunded for all it came to", async () => {
    const shop = make({ seed: ON_AMAZON, answers: { orders: [SOLD] } });
    await shop.look();
    shop.at.orders = [{ ...SOLD, status: "cancelled", total: 0, subtotal: 0, shipping: 0, lines: SOLD.lines.map(l => ({ ...l, price: 0 })) }];
    await shop.look();
    expect(shop.doc(AID)).toMatchObject({ paymentStatus: "refunded", refundedAmountMinor: 6800 });
    expect(shop.doc("books/mug").stockLevel).toBe(5);
  });

  test("a buyer's name and address go a month after the parcel left, never before it is sent, and only at Amazon", async () => {
    const shop = make({ seed: { ...ON_AMAZON, ...LISTED }, answers: { orders: [SOLD] } });
    await shop.look();
    const later = async days => { shop.at.now += days * DAY; shop.at.orders = []; await shop.look(); return shop.doc(AID).customer.name; };
    expect(await later(31)).toBe("Dana Buyer");
    shop.db.store.set(AID, { ...shop.doc(AID), status: "completed", fulfillmentStatus: "shipped", shippedAt: new Date(shop.at.now).toISOString() });
    expect(await later(8)).toBe("Dana Buyer");
    expect(await later(23)).toBe("Amazon buyer");
    expect(shop.doc(AID)).toMatchObject({ total: 68, customer: { address: { street: "", state: "NS", country: "Canada" } }, marketplace: { namesUntil: null, orderId: SOLD.id } });
  });

  test("a buyer's name and address still go on time after the owner disconnected", async () => {
    const shop = make({ seed: { ...ON_AMAZON, ...LISTED }, answers: { orders: [SOLD] } });
    await shop.look();
    shop.db.store.set(AID, { ...shop.doc(AID), status: "completed", fulfillmentStatus: "shipped", shippedAt: new Date(shop.at.now).toISOString() });
    for (const days of [31, 31]) { shop.at.now += days * DAY; shop.at.down = true; await shop.look(); }
    expect(shop.doc(AID).customer.name).toBe("Amazon buyer");
  });

  test("a place too slow to take everything at once is asked again for the rest", async () => {
    const shop = make({ seed: { "marketplaces/amazon": { ...ON_AMAZON["marketplaces/amazon"], listed: { mug: [], shirt: [] } } }, answers: { left: ["shirt"] } });
    expect((await shop.run({ step: "markup", place: "amazon", percent: 10 })).body).toMatchObject({ markup: 10 });
    expect(shop.of("market.sync").map(c => c.args.products.map(p => p.productId))).toEqual([["mug", "shirt"], ["shirt"]]);
  });
});
