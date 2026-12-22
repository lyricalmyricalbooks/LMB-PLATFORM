import { describe, it, expect } from "vitest";
import { attentionReason, badgeText, gridCounts, gridOrders, gridTabOf, itemCount, listFulfilment, packableOf, batchOf, printableOf, listOrders, listPayment, outsideQueue, paymentChip, shipsTo, stationQueue, stationStats, stationStep } from "./shipStation";
import { packingKey } from "./fulfillment";

const address = { street: "1 Main", city: "Toronto", state: "ON", zip: "M1M1M1", country: "Canada" };
const paid = (id: string, paidAt: string, extra: any = {}) => {
  const o: any = { id, orderId: id, paymentStatus: "paid", paidAt, items: [{ id: "b", title: "Book", quantity: 1 }], customer: { name: "Reader", email: "r@x.com", address }, ...extra };
  o.operations = { addressReviewed: JSON.stringify(["1 Main", "Toronto", "ON", "M1M1M1", "Canada"]), ...(extra.operations || {}) };
  return o;
};
const packed = (o: any) => ({ ...o, operations: { ...o.operations, packed: packingKey(o) } });

describe("ship station", () => {
  const orders = [
    paid("NEW", "2026-10-06T10:00:00Z"),
    packed(paid("OLD", "2026-10-04T10:00:00Z")),
    packed(paid("LABELLED", "2026-10-05T10:00:00Z", { labelUrl: "https://x/label.pdf", operations: { labelBoughtAt: "2026-10-07T15:00:00Z" } })),
    paid("SHIPPED", "2026-10-03T10:00:00Z", { fulfillmentStatus: "shipped" }),
    paid("DONE", "2026-09-03T10:00:00Z", { fulfillmentStatus: "delivered" }),
    paid("REFUNDED", "2026-09-02T10:00:00Z", { paymentStatus: "refunded" }),
    paid("PRE", "2026-10-02T10:00:00Z", { items: [{ id: "b", title: "Book", quantity: 1, preorder: true, releaseDate: "2099-01-01" }] }),
    { id: "ETRANSFER", paymentStatus: "pending", createdAt: "2026-10-05T00:00:00Z", items: [{ id: "b", quantity: 2 }] },
    { id: "ABANDONED", paymentStatus: "unpaid", createdAt: "2026-10-05T00:00:00Z", items: [{ id: "b", quantity: 1 }] },
    paid("TEST", "2026-10-01T10:00:00Z", { isTest: true }),
  ];

  it("sorts the order list into the mockup's pills, newest first", () => {
    const ids = (f: Parameters<typeof listOrders>[1]) => listOrders(orders, f).map((o) => o.id);
    expect(ids("unfulfilled")).toEqual(expect.arrayContaining(["NEW", "OLD", "LABELLED"]));
    expect(ids("unfulfilled")).not.toContain("SHIPPED");
    expect(ids("unpaid")).toEqual(["ETRANSFER"]);
    expect(ids("shipped")).toEqual(expect.arrayContaining(["SHIPPED", "DONE"]));
    expect(ids("refunded")).toEqual(["REFUNDED"]);
    expect(ids("all")).not.toContain("TEST");
    expect(listOrders(orders, "all", true).map((o) => o.id)).toContain("TEST");
  });

  it("names payment and fulfilment in the mockup's words", () => {
    const byId = (id: string) => orders.find((o: any) => o.id === id);
    expect(listPayment(byId("NEW")).text).toBe("Paid");
    expect(listPayment(byId("ETRANSFER")).text).toBe("Unpaid");
    expect(listPayment(byId("REFUNDED")).text).toBe("Refunded");
    expect(listFulfilment(byId("OLD")).text).toBe("To ship");
    expect(listFulfilment(byId("SHIPPED")).text).toBe("Shipped");
    expect(listFulfilment(byId("DONE")).text).toBe("Done");
    expect(listFulfilment(byId("ETRANSFER")).text).toBe("Draft");
    expect(listFulfilment(byId("PRE")).text).toBe("Pre-order");
    expect(listFulfilment(paid("BAD", "2026-10-06T10:00:00Z", { operations: { addressReviewed: "" } })).text).toBe("Needs a look");
  });

  it("queues the work to do in order and names the next step", () => {
    // Problems, then packing, then labels; oldest first within each.
    expect(stationQueue(orders).map((o) => o.id)).toEqual(["NEW", "OLD", "LABELLED"]);
    expect(stationStep(orders[0]).text).toBe("Pack");
    expect(stationStep(orders[1]).text).toBe("Label");
    expect(stationStep(orders[2]).text).toBe("Hand over");
  });

  it("counts what is left, labels bought on the shop's day and the oldest wait", () => {
    const now = Date.parse("2026-10-07T20:00:00Z");
    expect(stationStats(orders, now)).toEqual({ toShip: 3, labelsToday: 1, oldestDays: 3 });
    expect(stationStats([], now)).toEqual({ toShip: 0, labelsToday: 0, oldestDays: 0 });
  });

  it("links the orders waiting outside the queue", () => {
    expect(outsideQueue(orders)).toEqual({ preorders: 1, waitingPayment: 1, inTransit: 1 });
  });

  it("splits the covers page into Open, Completed and All orders", () => {
    expect(gridOrders(orders, "open").map((o) => o.id)).toEqual(["NEW", "LABELLED", "ETRANSFER", "OLD", "SHIPPED", "PRE"]);
    expect(gridOrders(orders, "completed").map((o) => o.id)).toEqual(["DONE"]);
    expect(gridTabOf(orders.find((o) => o.id === "REFUNDED"))).toBe("");
    expect(gridTabOf(orders.find((o) => o.id === "ABANDONED"))).toBe("");
    expect(gridCounts(orders)).toEqual({ open: 6, completed: 1, all: 9 });
    expect(gridCounts(orders, true).all).toBe(10);
    expect(gridOrders(orders, "all", "", "oldest").map((o) => o.id)[0]).toBe("REFUNDED");
    expect(gridOrders(orders, "all", "labelled").map((o) => o.id)).toEqual(["LABELLED"]);
  });

  it("archived orders leave Open but stay in All orders", () => {
    const archived = { ...orders[0], archivedAt: "2026-10-07T00:00:00Z" };
    expect(gridTabOf(archived)).toBe("");
    expect(gridOrders([archived], "all")).toHaveLength(1);
  });

  it("card words", () => {
    expect(itemCount(orders[7])).toBe("2 items");
    expect(itemCount(orders[0])).toBe("1 item");
    expect(paymentChip(orders[0]).text).toBe("Paid");
    expect(paymentChip(orders[5]).text).toBe("Refunded");
    expect(paymentChip(orders[7]).text).toBe("Payment due");
    expect(shipsTo(orders[0])).toBe("Toronto");
    expect(badgeText("⚠ Fix the address")).toBe("Fix the address");
    expect(badgeText("Refunded")).toBe("Refunded");
    expect(shipsTo({ customer: { address: { city: "Portland", country: "US" } } })).toBe("Portland, US");
    expect(shipsTo({ fulfillmentSelection: { method: "pickup" } })).toBe("Pickup");
  });
});

describe("bulk Mark packed on the order list", () => {
  it("packs only ticked orders whose next step is packing, and counts the rest", () => {
    const fresh = paid("FRESH", "2026-10-06T10:00:00Z");
    const done = packed(paid("PACKED", "2026-10-05T10:00:00Z"));
    const unchecked = { ...paid("ADDR", "2026-10-05T10:00:00Z"), operations: {} };
    const other = paid("OTHER", "2026-10-05T10:00:00Z");
    const { pack, skipped } = packableOf([fresh, done, unchecked, other], new Set(["FRESH", "PACKED", "ADDR"]));
    expect(pack.map((o) => o.id)).toEqual(["FRESH"]);
    expect(skipped).toBe(2);
    expect(packableOf([fresh], new Set()).pack).toEqual([]);
  });
});

describe("bulk Mark shipped, Mark delivered and printing on the order list", () => {
  const labelled = (o: any) => ({ ...o, labelUrl: "https://label.example/1.pdf", trackingNumber: "123", trackingCarrier: "Canada Post" });
  it("ships only packed orders with a bought label", () => {
    const ready = labelled(packed(paid("READY", "2026-10-06T10:00:00Z")));
    const noLabel = packed(paid("NOLABEL", "2026-10-06T10:00:00Z"));
    const notPacked = labelled(paid("FRESH", "2026-10-06T10:00:00Z"));
    const test = { ...ready, id: "TEST", isTest: true };
    const { act, skipped } = batchOf([ready, noLabel, notPacked, test], new Set(["READY", "NOLABEL", "FRESH", "TEST"]), "ship");
    expect(act.map((o) => o.id)).toEqual(["READY"]);
    expect(skipped).toBe(3);
  });
  it("marks delivered only parcels already on their way", () => {
    const sent = { ...packed(paid("SENT", "2026-10-06T10:00:00Z")), fulfillmentStatus: "shipped" };
    const home = packed(paid("HOME", "2026-10-06T10:00:00Z"));
    expect(batchOf([sent, home], new Set(["SENT", "HOME"]), "deliver").act.map((o) => o.id)).toEqual(["SENT"]);
  });
  it("prints slips for real paid orders only", () => {
    const a = paid("A", "2026-10-06T10:00:00Z");
    const unpaid = { ...paid("U", "2026-10-06T10:00:00Z"), paymentStatus: "unpaid" };
    const test = { ...a, id: "T", isTest: true };
    expect(printableOf([a, unpaid, test], new Set(["A", "U", "T"])).map((o) => o.id)).toEqual(["A"]);
  });
});

describe("attentionReason", () => {
  const order = { paymentStatus: "paid", items: [{ quantity: 1 }], fulfillmentSelection: { method: "pickup" } };
  it("says why an order needs a look, and nothing for the rest", () => {
    expect(attentionReason({ ...order, operations: { hold: true } })).toBe("On hold");
    expect(attentionReason({ ...order, customerRequest: { status: "open" } })).toBe("Customer asked to cancel or return");
    expect(attentionReason({ ...order, items: [] })).toBe("No items");
    expect(attentionReason({ ...order, paymentStatus: "pending" })).toBe("");
  });
});
