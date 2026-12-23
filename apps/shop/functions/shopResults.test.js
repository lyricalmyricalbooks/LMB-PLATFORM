import { beforeEach, describe, expect, it } from "vitest";
import { createShopResults } from "./shopResults.js";
import { createShopLookups } from "./shopLookups.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const NOW = new Date("2026-12-22T15:00:00Z");
const noon = (day) => `${day}T15:00:00.000Z`;
const order = (day, quantity, over = {}) => ({ paymentStatus: "paid", createdAt: noon(day), total: quantity * 10, items: [{ id: "fig", quantity, price: 10 }], customer: { name: "Ada Lovelace" }, ...over });
const saleLine = (over = {}) => ({ productId: "fig", variantId: "", field: "isOnSale", from: false, to: true, product: "Fig candle", ...over });
const sale = (day, over = {}) => ({ action: "sale.start", status: "done", appliedAt: noon(day), applied: [0], lines: [saleLine()], ...over });
const seed = (over = {}) => ({
  "books/fig": { title: "Fig candle", createdAt: noon("2026-01-01") },
  "orders/a": order("2026-12-05", 9), "orders/b": order("2026-12-10", 5), "orders/c": order("2026-11-25", 5),
  "orders/late": order("2026-12-18", 50), "orders/early": order("2026-11-17", 50), "orders/test": order("2026-12-06", 40, { isTest: true }), "orders/unpaid": order("2026-12-06", 40, { paymentStatus: "unpaid" }),
  "helperChanges/s": sale("2026-12-02"), ...over,
});
const results = (docs) => createShopResults({ db: fakeDb(docs), now: () => NOW });
beforeEach(resetClock);

describe("did it work", () => {
  it("sets the two weeks after a sale beside the two weeks before, and never who bought", async () => {
    const items = await results(seed()).list();
    expect(items).toEqual([{ id: "result-s", title: "The sale on Fig candle: 14 sold, against 5 before", why: "Two weeks each side. $140 came in, against $50.", done: true }]);
  });

  it("waits until the two weeks are over, and stops after two more", async () => {
    expect(await results(seed({ "helperChanges/s": sale("2026-12-10") })).list()).toEqual([]);
    expect(await results(seed({ "helperChanges/s": sale("2026-11-20") })).list()).toEqual([]);
  });

  it("counts a sale set up ahead from its own first day", async () => {
    const lines = [saleLine(), saleLine({ field: "saleStartsAt", from: null, to: "2026-12-02" })];
    expect((await results(seed({ "helperChanges/s": sale("2026-10-20", { applied: [0, 1], lines }) })).list())[0].title).toContain("14 sold, against 5");
  });

  it("says nothing of what was undone, of a word change, or of a product too new to compare", async () => {
    expect(await results(seed({ "helperChanges/s": sale("2026-12-02", { status: "undone" }) })).list()).toEqual([]);
    expect(await results(seed({ "helperChanges/s": { ...sale("2026-12-02"), action: "product.update", lines: [saleLine({ field: "title" })] } })).list()).toEqual([]);
    expect(await results(seed({ "books/fig": { title: "Fig candle", createdAt: noon("2026-11-28") } })).list()).toEqual([]);
  });

  it("names the product, not the size, for a new price, and says when the numbers are small", async () => {
    const change = { ...sale("2026-12-02"), action: "product.update", lines: [saleLine({ variantId: "l", field: "price", product: "Fig candle, Large" })] };
    const [item] = await results({ ...seed({ "helperChanges/s": change }), "orders/a": order("2026-12-05", 1), "orders/b": order("2026-12-10", 1) }).list();
    expect(item.title).toBe("The new price of Fig candle: 2 sold, against 5 before");
    expect(item.why).toContain("could be chance");
  });

  it("counts what a code brought in, or that nobody used it", async () => {
    const made = { action: "discount.create", status: "done", appliedAt: noon("2026-12-02"), lines: [], make: { type: "discount", data: { code: "TEN" } } };
    const used = order("2026-12-05", 3, { appliedDiscount: { code: "ten" }, discount: 3 });
    expect((await results(seed({ "helperChanges/s": made, "orders/a": used })).list())[0]).toMatchObject({ title: "The code TEN brought in 1 order", why: "Worth $30 in two weeks, after $3 off." });
    expect((await results(seed({ "helperChanges/s": made })).list())[0].title).toBe("Nobody has used the code TEN");
  });

  it("answers the chat while a sale still runs, over as many days each side", async () => {
    const db = fakeDb(seed({ "helperChanges/s": sale("2026-12-16") }));
    const { label, result } = await createShopLookups({ db, now: () => NOW }).run({ what: "results" });
    expect(label).toBe("what your sales, prices, codes and Google words did");
    expect(result.changes).toEqual([{ what: "the sale on Fig candle", from: "2026-12-16", daysCounted: 6, sold: 50, money: 500, soldBefore: 5, moneyBefore: 50 }]);
  });
});
