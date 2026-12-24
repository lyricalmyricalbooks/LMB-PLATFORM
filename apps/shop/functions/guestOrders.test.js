import { describe, it, expect } from "vitest";
import { createGuestOrderActions } from "./guestOrders.js";
import { planPaused } from "./shopSettings.js";

function makeFakeDb({ status = { access: "open" } } = {}) {
  const collections = new Map();
  const col = (name) => {
    if (!collections.has(name)) collections.set(name, new Map());
    const docs = collections.get(name);
    return {
      doc(id) {
        return {
          async get() {
            const val = docs.get(id);
            return { exists: val !== undefined, data: () => val };
          },
          async create(payload) {
            if (docs.has(id)) {
              const err = new Error("6 ALREADY_EXISTS");
              err.code = 6;
              throw err;
            }
            docs.set(id, { ...payload });
          },
          async set(payload) {
            docs.set(id, { ...payload });
          },
          async delete() {
            docs.delete(id);
          },
        };
      },
    };
  };
  collections.set("platform", new Map([["status", status]]));
  return { collection: col, _collections: collections };
}

function makeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (data) => { res.body = data; return res; };
  return res;
}

const validDraft = () => ({
  customer: {
    name: "Reader One",
    email: "reader@example.com",
    address: { street: "123 Main St", city: "Montreal", state: "QC", zip: "H2X 1Y4", country: "CA" },
    billingAddress: { state: "QC", country: "CA" },
  },
  items: [{ id: "book-1", title: "Book One", quantity: 1, price: 20 }],
  subtotal: 20,
  discount: 0,
  shipping: 5,
  tax: 1,
  total: 26,
});

describe("guestOrders", () => {
  it("creates an unpaid guest order and replays idempotently", async () => {
    const db = makeFakeDb();
    const handler = createGuestOrderActions({ db, planPaused, hitLimit: async () => true, LIMITS: { checkout: {} } });

    const req1 = { headers: { "idempotency-key": "idem-123" }, body: { orderDraft: validDraft(), notes: ["EU consent"] } };
    const res1 = makeRes();
    await handler(req1, res1);

    expect(res1.statusCode).toBe(200);
    expect(res1.body.ok).toBe(true);
    expect(res1.body.orderId).toMatch(/^[0-9A-Z]{4}-\d{6}-[0-9A-Z]{4}$/);
    expect(res1.body.trackingKey).toHaveLength(64);
    expect(db._collections.get("orders").size).toBe(1);

    const res2 = makeRes();
    await handler(req1, res2);
    expect(res2.statusCode).toBe(200);
    expect(res2.body.duplicate).toBe(true);
    expect(res2.body.orderId).toBe(res1.body.orderId);
    expect(db._collections.get("orders").size).toBe(1);
  });

  it("never lets the page say it was paid, or add anything checkout doesn't send", async () => {
    const db = makeFakeDb();
    const handler = createGuestOrderActions({ db, planPaused, hitLimit: async () => true, LIMITS: { checkout: {} } });
    const res = makeRes();
    await handler({ headers: {}, body: { orderDraft: {
      ...validDraft(), status: "processing", paymentStatus: "paid", paidAt: "2026-01-01", downloadToken: "mine", trackingKey: "mine",
      inventoryDecrementedAt: "2026-01-01", isTest: true, stripePaymentIntentId: "pi_1", refundedAmountMinor: 5, paymentMethod: "Gift from the owner",
      orderNote: "Ring the bell", tipMinor: 200, giftCards: [{ code: "AAAA" }], fulfillmentSelection: { method: "shipping", optionId: "s1" },
    } } }, res);
    const order = db._collections.get("orders").get(res.body.orderId);
    expect(order).toMatchObject({ status: "pending_payment", paymentStatus: "unpaid", paymentMethod: "Stripe", orderNote: "Ring the bell", tipMinor: 200, giftCards: [{ code: "AAAA" }], fulfillmentSelection: { method: "shipping", optionId: "s1" } });
    for (const field of ["paidAt", "downloadToken", "inventoryDecrementedAt", "isTest", "stripePaymentIntentId", "refundedAmountMinor"]) expect(order).not.toHaveProperty(field);
    expect(order.trackingKey).toHaveLength(64);
  });

  it("refuses orders when shop is paused or closed", async () => {
    const db = makeFakeDb({ status: { access: "paused" } });
    const handler = createGuestOrderActions({ db, planPaused, hitLimit: async () => true, LIMITS: { checkout: {} } });
    const res = makeRes();
    await handler({ headers: {}, body: { orderDraft: validDraft() } }, res);
    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe("shop_paused");
  });

  it("validates email, items, and totals", async () => {
    const db = makeFakeDb();
    const handler = createGuestOrderActions({ db, planPaused, hitLimit: async () => true, LIMITS: { checkout: {} } });

    const badEmail = makeRes();
    await handler({ headers: {}, body: { orderDraft: { ...validDraft(), customer: { email: "nope" } } } }, badEmail);
    expect(badEmail.statusCode).toBe(400);

    const badTotal = makeRes();
    await handler({ headers: {}, body: { orderDraft: { ...validDraft(), total: -5 } } }, badTotal);
    expect(badTotal.statusCode).toBe(400);
  });

  const attempt = async (handler) => {
    const res = makeRes();
    await handler({ headers: { "idempotency-key": "same-bag" }, body: { orderDraft: validDraft() } }, res);
    return res.body;
  };

  it("starts a new order when the same shopper buys the same bag again later", async () => {
    const db = makeFakeDb();
    const handler = createGuestOrderActions({ db, planPaused, hitLimit: async () => true, LIMITS: { checkout: {} } });
    const first = await attempt(handler);
    const orders = db._collections.get("orders");
    orders.get(first.orderId).paymentStatus = "paid";

    // Straight after paying, a repeat is a lost reply: the paid order stays the answer, so nothing is charged twice.
    expect((await attempt(handler)).orderId).toBe(first.orderId);

    // A month later it is a new purchase.
    const [claim] = db._collections.get("guest-order-claims").values();
    claim.createdAt = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const again = await attempt(handler);
    expect(again.orderId).not.toBe(first.orderId);
    expect(again.duplicate).toBeUndefined();
    expect(orders.size).toBe(2);
    // And that new attempt is itself retry-safe.
    expect((await attempt(handler)).orderId).toBe(again.orderId);
  });

  it("starts a new order after the earlier one was cancelled or was a paid test", async () => {
    const db = makeFakeDb();
    const handler = createGuestOrderActions({ db, planPaused, hitLimit: async () => true, LIMITS: { checkout: {} } });
    const first = await attempt(handler);
    const orders = db._collections.get("orders");
    orders.get(first.orderId).status = "cancelled";
    const second = await attempt(handler);
    expect(second.orderId).not.toBe(first.orderId);
    Object.assign(orders.get(second.orderId), { paymentStatus: "paid", isTest: true });
    expect((await attempt(handler)).orderId).not.toBe(second.orderId);
    expect(orders.size).toBe(3);
  });
});
