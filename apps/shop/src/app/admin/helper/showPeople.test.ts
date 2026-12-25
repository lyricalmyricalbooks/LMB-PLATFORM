import { beforeEach, describe, expect, it, vi } from "vitest";

const order = (id: string, name: string, email: string, daysAgo: number, total: number, over = {}) => ({
  id, orderId: `LM-${id}`, createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(), paymentStatus: "paid", total, currency: "CAD",
  customer: { name, email, address: { street: "1 Main St", city: "Toronto", country: "Canada" } }, items: [{ id: "mug", title: "Mug", quantity: 2 }], ...over,
});
const shop = vi.hoisted(() => ({ orders: [] as any[], bookings: [] as any[] }));
vi.mock("../ordersCache", () => ({ getOrdersCached: async () => shop.orders, invalidateOrders: () => {} }));
vi.mock("../bookingsApi", () => ({ readBookingsBetween: async () => shop.bookings, bookingsAdmin: async () => ({}) }));
vi.mock("../api", () => ({ adminApi: { listCustomerNotes: async () => [], getOrderById: async (id: string) => shop.orders.find((o) => o.id === id) || null } }));

import { orderShown, showCustomers, showOrder } from "./showPeople";

const rows = async (args: any) => ((await showCustomers.check(args)) as any).rows as [string, string][];
beforeEach(() => {
  shop.bookings = [];
  shop.orders = [
    order("1", "Ada Lovelace", "ada@example.com", 5, 40), order("2", "Ada Lovelace", "ada@example.com", 200, 30),
    order("3", "Bo Diaz", "bo@example.com", 300, 100, { items: [{ id: "print", title: "Print", quantity: 1 }] }), order("4", "Ada Byron", "byron@example.com", 2, 10),
  ];
});

describe("who the customers are, in the owner's browser", () => {
  it("puts the best first, by what they spent", async () => {
    const best = await rows({ about: "best" });
    expect(best.map(([name]) => name)).toEqual(["Bo Diaz", "Ada Lovelace", "Ada Byron"]);
    expect(best[1][1]).toMatch(/70\.00.*2 orders/);
  });
  it("knows who went quiet, who is new and who bought one thing", async () => {
    expect((await rows({ about: "quiet" })).map(([name]) => name)).toEqual(["Bo Diaz"]);
    expect((await rows({ about: "new" })).map(([name]) => name)).toEqual(["Ada Byron"]);
    const bought = await rows({ about: "bought", productId: "mug" });
    expect(bought.map(([name]) => name)).toEqual(["Ada Byron", "Ada Lovelace"]);
    expect(bought[1][1]).toMatch(/^4 bought/);
    expect(await rows({ about: "bought", productId: "bowl" })).toEqual([["Bought on your website", "Nobody yet"]]);
  });
  it("shows one person, or asks which when a name fits several", async () => {
    expect(Object.fromEntries(await rows({ about: "person", who: "bo diaz" }))).toMatchObject({ Email: "bo@example.com", "Order LM-3": expect.stringContaining("100.00") });
    const two = await rows({ about: "person", who: "Ada" });
    expect(two[0][0]).toBe("Which one");
    expect(two).toHaveLength(3);
    expect(await showCustomers.check({ about: "person", who: "Zed" })).toEqual({ stop: "I can't find Zed among your customers." });
  });
  it("counts bookings for a shop that only takes those", async () => {
    shop.orders = [];
    shop.bookings = [{ status: "confirmed", start: "2026-01-02T15:00:00Z", customer: { name: "Cy", email: "cy@example.com" } }];
    expect(await rows({ about: "best" })).toEqual([["Cy", "1 booking", "customers/cy@example.com"]]);
  });
  it("shows one whole order with who it is for", async () => {
    const seen = Object.fromEntries(((await showOrder.check({ orderId: "1" })) as any).rows);
    expect(seen).toMatchObject({ Who: "Ada Lovelace, ada@example.com", "Going to": "1 Main St, Toronto, Canada", "Where it stands": "Needs attention" });
    expect(seen.Total).toMatch(/40\.00.*paid/);
  });
  it("says how far along an order is, and draws no steps where nothing travels", () => {
    const o = (over: object) => orderShown({ paymentStatus: "paid", status: "paid", total: 40, items: [{ id: "mug", title: "Mug", quantity: 2, price: 20 }], ...over });
    expect(o({ fulfillmentStatus: "delivered" })).toMatchObject({ says: "It has arrived", at: 3 });
    expect(o({ fulfillmentStatus: "shipped" })).toMatchObject({ says: "On its way", at: 2 });
    expect(o({ paymentStatus: "unpaid" })).toMatchObject({ says: "Not paid yet", at: -1 });
    expect(o({ fulfillmentSelection: { method: "pickup" }, fulfillmentStatus: "ready_for_pickup" })).toMatchObject({ says: "Ready to be collected", steps: ["Paid", "Ready", "Collected"], at: 1 });
    expect(o({ status: "cancelled" }).steps).toBeUndefined(); expect(o({ paymentStatus: "refunded" })).toMatchObject({ says: "Refunded" });
    expect(o({}).items[0]).toMatchObject({ title: "Mug", detail: "2 of these" }); expect(o({}).items[0].price).toMatch(/40\.00/);
  });
});
