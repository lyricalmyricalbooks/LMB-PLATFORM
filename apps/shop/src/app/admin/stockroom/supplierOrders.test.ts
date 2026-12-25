import { describe, expect, it } from "vitest";
import { deriveOnHand } from "@stockroom/inventory.js";
import { MERGED_SETTING_KEYS, mergeSettingDoc } from "@stockroom/merge-state.js";
import {
  addOrder, closeOrder, deliveryCost, deliveryId, draftLines, findOrderable, likelySupplier, linesProblem, nextNumber, onTheWay, orderables, orderTotal, readDesk, recordDelivery,
  splitDelivery, stillToOrder, stockDelivery, supplierProblem, type NewOrder,
} from "./supplierOrders";

const river = { id: "r", name: "Riverside Print", email: "orders@riverside.example" };
const order = (over: Partial<NewOrder> = {}): NewOrder => ({
  id: "o1", supplier: river, note: "Back door", currency: "CAD", dueBy: "2027-01-10", how: "email", number: 1, now: 1000,
  lines: [{ key: "s:tide", title: "Low Tide", qty: "120", cost: "4.5" }, { key: "s:moss", title: "Small Mosses", qty: "60", cost: "3.5" }, { key: "s:no", title: "None", qty: "0", cost: "" }], ...over,
});
const low = (key: string, suggested: number) => ({ key, title: key, source: "stockroom" as const, onHand: 2, threshold: 5, sold30: 9, soldLastMonth: 9, weeksLeft: 1, suggested });
const deskOf = (raw: unknown) => readDesk(raw);
const first = (raw: unknown) => deskOf(raw).orders[0];

describe("sending an order", () => {
  it("keeps what was ordered, from whom and at what price, once however often it is pressed", () => {
    const one = addOrder(order())(null);
    const two = addOrder(order())(one);
    expect(two.orders).toHaveLength(1);
    expect(first(two)).toMatchObject({ number: 1, supplier: "Riverside Print", status: "sent", lines: [{ key: "s:tide", qty: 120, cost: 4.5, came: 0 }, { key: "s:moss", qty: 60 }] });
    expect(deskOf(two).usual["s:tide"]).toEqual({ supplierId: "r", cost: 4.5 });
    expect(nextNumber(deskOf(two))).toBe(2);
  });
  it("adds up only when every line has a price", () => {
    expect(orderTotal(order().lines)).toEqual({ total: 750, complete: true });
    expect(orderTotal([{ qty: 1, cost: "2" }, { qty: 1, cost: "" }]).complete).toBe(false);
    expect(orderTotal([]).complete).toBe(false);
  });
  it("asks for what is missing", () => {
    expect(linesProblem([{ key: "a", title: "A", qty: "0", cost: "" }])).toMatch(/at least one/);
    expect(linesProblem([{ key: "a", title: "A", qty: "1", cost: "4,5x" }])).toMatch(/prices/);
    expect(supplierProblem({ name: "", email: "" }, false)).toEqual({ name: expect.any(String) });
    expect(supplierProblem({ name: "R", email: "" }, true)).toEqual({ email: expect.any(String) });
    expect(supplierProblem({ name: "R", email: "a@x.com, b@x.com" }, false)).toEqual({ email: expect.any(String) });
    expect(supplierProblem(river, true)).toBeNull();
  });
  it("starts from what is low, less what is on its way, for the supplier who makes it", () => {
    const desk = deskOf({ ...addOrder(order())(null), suppliers: [river, { id: "k", name: "Kiln", email: "" }], usual: { "s:tide": { supplierId: "r", cost: 4.5 }, "s:mug": { supplierId: "k", cost: 2 } } });
    const rows = stillToOrder([low("s:tide", 150), low("s:mug", 10), low("s:new", 5), low("s:moss", 40)], onTheWay(desk));
    expect(rows.map((r) => r.suggested)).toEqual([30, 10, 5, 0]);
    expect(likelySupplier(desk, rows.slice(0, 1))).toBe("r");
    expect(draftLines(desk, rows, "r", [{ key: "s:new", title: "New", onHand: 1, cost: 1.25 }])).toEqual([
      { key: "s:tide", title: "s:tide", qty: "30", cost: "4.5" }, { key: "s:new", title: "s:new", qty: "5", cost: "1.25" }]);
  });
  it("an order added on each of two devices keeps both", () => {
    expect(MERGED_SETTING_KEYS.has("supplierOrders")).toBe(true);
    const base = JSON.stringify(addOrder(order())(null));
    const here = addOrder(order({ id: "o2", number: 2 }))(JSON.parse(base));
    const there = addOrder(order({ id: "o3", number: 3 }))(JSON.parse(base));
    expect(deskOf(mergeSettingDoc(base, JSON.stringify(there), here).value).orders.map((o) => o.id).sort()).toEqual(["o1", "o2", "o3"]);
  });
});

describe("ticking it off", () => {
  const sent = addOrder(order())(null);
  it("keeps what didn't come on the order, then finishes when it does", () => {
    const id = deliveryId(first(sent));
    const some = recordDelivery("o1", { id, at: 2000, lines: [{ key: "s:tide", qty: 120 }, { key: "s:moss", qty: 48 }] })(sent);
    expect(first(some).status).toBe("sent");
    expect(onTheWay(deskOf(some))).toEqual(new Map([["s:moss", 12]]));
    expect(recordDelivery("o1", { id, at: 2000, lines: [{ key: "s:moss", qty: 48 }] })(some)).toEqual(some);
    const all = recordDelivery("o1", { id: deliveryId(first(some)), at: 3000, lines: [{ key: "s:moss", qty: 12 }] })(some);
    expect(first(all)).toMatchObject({ status: "arrived", closedAt: 3000 });
    expect(() => recordDelivery("o1", { id: "late", at: 1, lines: [] })(all)).toThrow(/finished/);
  });
  it("is cancelled when nothing came and finished when some did", () => {
    expect(first(closeOrder("o1", 5)(sent)).status).toBe("cancelled");
    const some = recordDelivery("o1", { id: "o1-1", at: 2, lines: [{ key: "s:tide", qty: 1 }] })(sent);
    expect(first(closeOrder("o1", 5)(some)).status).toBe("arrived");
    expect(() => closeOrder("gone", 5)(sent)).toThrow(/no longer/);
  });
  it("bills only what came, and only when it is priced", () => {
    expect(deliveryCost(first(sent), [{ key: "s:tide", qty: 10 }, { key: "s:moss", qty: 0 }])).toBe(45);
    expect(deliveryCost({ ...first(sent), lines: [{ key: "s:tide", title: "", qty: 1, cost: null, came: 0 }] }, [{ key: "s:tide", qty: 1 }])).toBeNull();
  });
});

describe("the count", () => {
  const book = { id: "tide", title: "Low Tide", maxPrint: 200, productionCost: 900, threshold: 10 };
  const state = { hist: [{ qty: 191 }] };
  it("goes up by what came, keeps the cost of one right, and never adds the same boxes twice", () => {
    expect(deriveOnHand(state, book as never)).toBe(9);
    const add = stockDelivery("o1-1", [{ id: "tide", qty: 100, cost: 4.5 }]);
    const once = add({ tide: book, _deletedDefaults: ["x"] });
    expect(deriveOnHand(state, once.tide)).toBe(109);
    expect(once.tide.productionCost / once.tide.maxPrint).toBe(4.5);
    expect(once._deletedDefaults).toEqual(["x"]);
    expect(add(once)).toEqual(once);
    // Pressed again with a corrected number: only the difference moves.
    expect(deriveOnHand(state, stockDelivery("o1-1", [{ id: "tide", qty: 90, cost: 4.5 }])(once).tide)).toBe(99);
  });
  it("gives an item with no print run one that leaves today's count as it was", () => {
    const loose = { stock: 7, hist: [{ qty: 3 }] };
    const after = stockDelivery("d", [{ id: "mug", qty: 5, cost: null }], { mug: loose })({ mug: { id: "mug", title: "Mug" } });
    expect(deriveOnHand(loose, after.mug)).toBe(12);
  });
  it("adds nothing at all when one item is gone", () => {
    expect(() => stockDelivery("d", [{ id: "tide", qty: 5, cost: null }, { id: "gone", qty: 5, cost: null }])({ tide: book })).toThrow(/Nothing was added/);
  });
  it("knows which count each product lives in", () => {
    expect(splitDelivery([{ key: "s:tide", qty: 2 }, { key: "w:tee::large", qty: 3 }, { key: "s:none", qty: 0 }])).toEqual({ stockroom: [{ id: "tide", key: "s:tide", qty: 2 }], website: [{ id: "tee::large", key: "w:tee::large", qty: 3 }] });
  });
  it("lists every counted product once, with what one costs", () => {
    const all = orderables({ books: [book], states: { tide: state }, taxCenter: null } as never, [{ id: "web-tide", title: "Low Tide", stockLevel: 4 }, { id: "tee", title: "Tee", stockLevel: 3, trackInventory: true }]);
    expect(all).toEqual([{ key: "s:tide", title: "Low Tide", onHand: 9, cost: 4.5 }, { key: "w:tee", title: "Tee", onHand: 3, cost: null }]);
  });
});

describe("a product another page asks to order more of", () => {
  const all = [{ key: "s:tee", title: "Tee", onHand: 3, cost: 4 }, { key: "w:tee-s", title: "Tee, Small", onHand: 1, cost: null }];
  it("takes its own size first, then the product by name", () => {
    expect(findOrderable(all, { title: "tee", edition: "small" })?.key).toBe("w:tee-s");
    expect(findOrderable(all, { title: "Tee", edition: "Large" })?.key).toBe("s:tee");
    expect(findOrderable(all, { title: "Mug" })).toBeUndefined();
  });
});
