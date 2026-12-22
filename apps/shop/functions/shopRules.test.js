import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "./shopActions.js";
import { createShopRules } from "./shopRules.js";
import { createShopNotices } from "./shopNotices.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const now = () => new Date("2026-12-22T15:00:00Z");
let db, rules, actions;

beforeEach(() => {
  resetClock();
  db = fakeDb({
    "books/set": { title: "Gift set", retailPrice: 40, status: "published", trackInventory: true, stockLevel: 8 },
    "books/mug": { title: "Mug", retailPrice: 20, status: "published", trackInventory: true, stockLevel: 8 },
  });
  rules = createShopRules({ db });
  actions = createShopActions({ db, deleted: () => null, now });
});

const sale = (productIds) => actions.preview({ action: "sale.start", productIds, percentOff: 10 });

describe("what the owner asked the helper to remember", () => {
  it("keeps, replaces and clears", async () => {
    await rules.add([{ kind: "note", text: "  No  exclamation marks " }, { kind: "keep_stock", productId: "mug", keep: 5 }]);
    await rules.add([{ kind: "keep_stock", productId: "mug", keep: "10" }]);
    const saved = await rules.list();
    expect(saved.map((r) => r.text)).toEqual(["No exclamation marks", "Keep at least 10 of Mug"]);
    expect(await rules.notes()).toEqual(["No exclamation marks"]);
    expect((await rules.remove(saved[0].id)).map((r) => r.kind)).toEqual(["keep_stock"]);
  });

  it("refuses what it can't keep, writing nothing", async () => {
    await expect(rules.add([{ kind: "note", text: "" }])).rejects.toThrow("Say what to remember.");
    await expect(rules.add([{ kind: "never_sale", productId: "nope" }])).rejects.toThrow("no such product");
    await expect(rules.add([{ kind: "refund_all" }])).rejects.toThrow("that kind of thing");
    expect(await rules.list()).toEqual([]);
  });

  it("leaves a product out of a sale, and says so", async () => {
    await rules.add([{ kind: "never_sale", productId: "set" }]);
    const plan = await sale(["set", "mug"]);
    expect(plan.summary).toBe("Put 1 product on sale, 10% off, leaving out Gift set");
    expect(plan.changes.every((c) => c.productId === "mug")).toBe(true);
    await expect(sale(["set"])).rejects.toThrow("never to put Gift set on sale");
  });

  it("says when there are fewer than the owner keeps", async () => {
    const notices = createShopNotices({ db, now });
    expect((await notices.list()).some((n) => n.id === "restock")).toBe(false);
    await rules.add([{ kind: "keep_stock", productId: "mug", keep: 10 }]);
    expect((await notices.list()).find((n) => n.id === "restock").why).toBe("Mug");
  });

  it("offers a rule when a sale on the same product is turned down twice", async () => {
    const notices = createShopNotices({ db, now });
    for (let i = 0; i < 2; i += 1) await actions.dismiss((await actions.propose({ action: "sale.start", productIds: ["set"], percentOff: 10 })).id);
    const offer = (await notices.list()).find((n) => n.remember);
    expect(offer).toMatchObject({ id: "never-sale-set", remember: [{ kind: "never_sale", productId: "set" }] });
    await rules.add(offer.remember);
    expect((await notices.list()).some((n) => n.remember)).toBe(false);
  });
});
