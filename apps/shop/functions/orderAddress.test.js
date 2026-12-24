import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { orderChangeActions } = require("./orderAddress");
const { orderPaperActions, receiptFacts, receiptPdf } = require("./orderPapers");
const { canViewOrder, publicOrderView } = require("./orderAccess");
const { returnTransition, publicReturn, returnLabelFile } = require("./returns");
const { orderRequestRecord } = require("./customerRequests");
const { addressChangeProblem, newAddress } = require("./shared/orderChanges");

const HOME = { street: "12 Example St", unit: "", city: "Halifax", state: "NS", zip: "B3H 1A1", country: "Canada" };
const order = (extra = {}) => ({
  orderId: "A1042", trackingKey: "k".repeat(32), createdAt: "2026-12-20T15:00:00.000Z", status: "paid", paymentStatus: "paid", paymentMethod: "stripe",
  customer: { name: "Maya Chen", email: "maya@example.com", address: { ...HOME } }, addressVerified: true,
  items: [{ id: "b1", title: "Oak bowl", quantity: 2, price: 24 }], subtotal: 48, shipping: 10, tax: 7.54, total: 65.54, checkoutCurrency: "CAD", ...extra,
});
const DELETE = Symbol("delete");
function setup({ orders = { o1: order() }, ops = {}, website = {}, identity = null, files = {} } = {}) {
  const docs = { orders: { ...orders }, "order-operations": { ...ops }, settings: { website } };
  const ref = (c, id) => ({ c, id, get: async () => snap(c, id) });
  const snap = (c, id) => ({ exists: !!docs[c]?.[id], data: () => docs[c]?.[id] });
  const db = {
    collection: (c) => ({ doc: (id) => ref(c, id) }),
    runTransaction: (fn) => fn({
      get: async (r) => snap(r.c, r.id),
      update: (r, patch) => {
        const next = structuredClone(docs[r.c][r.id]);
        for (const [k, v] of Object.entries(patch)) {
          if (k === "customer.address") next.customer.address = v;
          else if (v === DELETE) delete next[k];
          else next[k] = v;
        }
        docs[r.c][r.id] = next;
      },
    }),
  };
  const sent = [];
  const common = { db, hitLimit: async () => true, LIMITS: { track: 1 }, orderRequestIdentity: async () => identity };
  const change = orderChangeActions({
    ...common, admin: { firestore: { FieldValue: { delete: () => DELETE } } }, ADMIN_TO: () => "owner@example.com", orderAdminUrl: (id) => `https://shop.example/admin#orders/${id}`,
    claimEmailSend: async () => true, sendEmail: async (m) => { sent.push(m); }, secret: () => "", escapeHtml: (s) => String(s).replace(/</g, "&lt;"), publicOrderView,
  });
  const read = vi.fn();
  const papers = orderPaperActions({
    ...common, canViewOrder, orderRequestKey: (req) => req.key, shopName: () => "Test Press", zone: () => "America/Halifax",
    bucket: () => ({ file: (path) => ({ getMetadata: async () => [{ size: 10 }], download: async () => { read(path); return [Buffer.from(files[path])]; } }) }),
  });
  const call = async (handler, body, extra = {}) => {
    const res = { code: 0, headers: {}, set(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, send(b) { this.body = b; return this; } };
    await handler({ body, headers: {}, ...extra }, res);
    return res;
  };
  return { docs, sent, read, call, ...change, ...papers };
}
const maya = { email: "Maya@Example.com", email_verified: true };
const moved = { ...HOME, street: "9 New Road", unit: "4", city: "Truro", zip: "B2N 1A1" };

describe("a shopper changes the delivery address", () => {
  it("saves it for the signed-in owner of the order, asks the shop to check it again and emails them", async () => {
    const t = setup({ identity: maya });
    const res = await t.call(t.handleOrderAddress, { orderId: "o1", address: moved });
    expect(res.code).toBe(200);
    expect(res.body.order.customer.address).toEqual(moved);
    const saved = t.docs.orders.o1;
    expect(saved.customer.address.street).toBe("9 New Road");
    expect(saved).not.toHaveProperty("addressVerified");
    expect(saved.total).toBe(65.54);
    expect(saved.activity.at(-1).message).toContain("12 Example St");
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0].html).toContain("9 New Road, 4");
  });

  it("refuses the tracking link alone, someone else, and an unproven email", async () => {
    for (const identity of [null, { ...maya, email_verified: false }]) {
      const t = setup({ identity });
      expect((await t.call(t.handleOrderAddress, { orderId: "o1", address: moved }, { key: "k".repeat(32) })).body.error).toBe("sign_in");
    }
    const other = setup({ identity: { email: "bo@example.com", email_verified: true } });
    expect((await other.call(other.handleOrderAddress, { orderId: "o1", address: moved })).code).toBe(404);
    expect(other.docs.orders.o1.customer.address).toEqual(HOME);
  });

  it("refuses once packed, when the shop switched it off, and to another province or country", async () => {
    const packed = setup({ identity: maya, ops: { o1: { packed: true } } });
    expect((await packed.call(packed.handleOrderAddress, { orderId: "o1", address: moved })).body.error).toBe("already_packed");
    const off = setup({ identity: maya, website: { accountChoices: { changeAddress: false } } });
    expect((await off.call(off.handleOrderAddress, { orderId: "o1", address: moved })).body.error).toBe("off");
    const t = setup({ identity: maya });
    expect((await t.call(t.handleOrderAddress, { orderId: "o1", address: { ...moved, state: "ON" } })).body.error).toBe("other_region");
    expect((await t.call(t.handleOrderAddress, { orderId: "o1", address: { ...moved, street: " " } })).body.error).toBe("incomplete");
    expect(t.sent).toHaveLength(0);
  });

  it("knows which orders can still change", () => {
    expect(addressChangeProblem(order())).toBeNull();
    expect(addressChangeProblem(order({ fulfillmentStatus: "shipped" }))).toBe("already_shipped");
    expect(addressChangeProblem(order({ labelUrl: "x" }))).toBe("already_packed");
    expect(addressChangeProblem(order({ paymentStatus: "unpaid" }))).toBe("not_paid");
    expect(addressChangeProblem(order({ status: "cancelled" }))).toBe("closed");
    expect(addressChangeProblem(order({ fulfillmentSelection: { method: "pickup" } }))).toBe("no_address");
    expect(addressChangeProblem(order({ items: [{ id: "g", giftCard: true, quantity: 1 }] }))).toBe("no_address");
    // The shop's own delivery round was priced by postal code.
    expect(newAddress(order({ fulfillmentSelection: { method: "local_delivery" } }), moved)).toEqual({ problem: "other_region" });
  });
});

describe("a receipt", () => {
  it("adds up from the order, in French when asked", () => {
    const o = order({ discount: 5, tip: 2, giftCardRedemptions: [{ last4: "PQRS", minor: 1000 }], paymentStatus: "partially_refunded", refund: { amount: 24 }, refundedAmountMinor: 2400 });
    const en = receiptFacts(o, { shopName: "Oak & Co", info: { email: "hello@example.com" }, location: { street: "1 Main", city: "Halifax" } }, { zone: "America/Halifax" });
    expect(en.items[0]).toMatchObject({ title: "Oak bowl", quantity: 2 });
    expect(en.items[0].amount).toContain("48.00");
    expect(en.sums.map((r) => r[0])).toEqual(["Subtotal", "Discount", "Delivery", "Tax", "Tip", "Gift card PQRS"]);
    expect(en.paidWith).toBe("Card");
    expect(en.date).toBe("December 20, 2026");
    expect(en.refunded).toMatch(/24/);
    const fr = receiptFacts(o, {}, { fr: true, fallbackName: "Test Press" });
    expect(fr.sums[0][0]).toBe("Sous-total");
    expect(fr.date).toBe("20 décembre 2026");
    expect(fr.shop).toBe("Test Press");
  });

  it("makes a PDF for a long order with letters the font lacks", async () => {
    const items = Array.from({ length: 60 }, (_, i) => ({ id: `b${i}`, title: `Łódź 東京 ${"very long title ".repeat(8)}${i}`, quantity: 1, price: 3 }));
    const pdf = await receiptPdf(receiptFacts(order({ items }), {}, { fallbackName: "Test Press" }));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const { PDFDocument } = require("pdf-lib");
    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThan(1);
  });

  it("goes only to someone who may open the order, and only once it's paid", async () => {
    const t = setup();
    expect((await t.call(t.handleOrderReceipt, { orderId: "o1" }, { key: "wrong" })).code).toBe(403);
    const ok = await t.call(t.handleOrderReceipt, { orderId: "o1" }, { key: "k".repeat(32) });
    expect(ok.code).toBe(200);
    expect(ok.headers["Content-Type"]).toBe("application/pdf");
    expect(ok.headers["Content-Disposition"]).toContain("receipt-A1042.pdf");
    const unpaid = setup({ orders: { o1: order({ paymentStatus: "unpaid" }) } });
    expect((await unpaid.call(unpaid.handleOrderReceipt, { orderId: "o1" }, { key: "k".repeat(32) })).body.error).toBe("not_paid");
  });
});

describe("a return's reason, wish and label", () => {
  const asked = order({ fulfillmentStatus: "delivered", customerRequest: { type: "return", status: "open", items: [{ index: 0, quantity: 1 }] } });
  const label = { path: "return-labels/o1/label-1.pdf", type: "application/pdf" };

  it("keeps only answers it knows, and only on a return", () => {
    expect(orderRequestRecord("return", "", { reason: "damaged", wants: "gift_card" }, "t")).toMatchObject({ reason: "damaged", wants: "gift_card" });
    expect(orderRequestRecord("return", "", { reason: "<b>", wants: 4 }, "t")).toEqual({ type: "return", message: "", status: "open", createdAt: "t" });
    expect(orderRequestRecord("cancel", "", { reason: "damaged" }, "t")).not.toHaveProperty("reason");
  });

  it("takes a label with the yes or later, only from the order's own folder", () => {
    const yes = returnTransition(asked, null, "approved", { orderId: "o1", instructions: "Pack it well", label }, "t1", "me");
    expect(yes.label).toEqual({ ...label, addedAt: "t1" });
    expect(publicReturn(yes).label).toEqual({ addedAt: "t1" });
    const without = returnTransition(asked, yes, "label", { orderId: "o1", label: null }, "t2", "me");
    expect(without).not.toHaveProperty("label");
    expect(returnTransition(asked, without, "label", { orderId: "o1", label }, "t3", "me").label.addedAt).toBe("t3");
    expect(() => returnTransition(asked, null, "label", { orderId: "o1", label }, "t", "me")).toThrow();
    expect(() => returnTransition(asked, without, "label", { orderId: "o1", label: { ...label, path: "backups/x.pdf" } }, "t", "me")).toThrow();
    for (const path of ["return-labels/o2/a.pdf", "return-labels/o1/../o2/a.pdf", "return-labels/o1/a.html"]) expect(returnLabelFile("o1", { path, type: "application/pdf" })).toBeNull();
  });

  it("streams the label to the customer without telling where it lives", async () => {
    const o = { ...asked, returnProgress: { state: "approved", label: { addedAt: "t", path: "secret" } } };
    expect(JSON.stringify(publicOrderView("o1", o))).not.toContain("secret");
    const t = setup({ orders: { o1: o }, ops: { o1: { returnCase: { state: "approved", label } } }, files: { [label.path]: "LABEL" } });
    const res = await t.call(t.handleReturnLabel, { orderId: "o1" }, { key: "k".repeat(32) });
    expect(res.body.toString()).toBe("LABEL");
    expect(res.headers["Cache-Control"]).toBe("private, no-store");
    expect((await t.call(t.handleReturnLabel, { orderId: "o1" }, { key: "no" })).code).toBe(403);
    const none = setup({ orders: { o1: asked } });
    expect((await none.call(none.handleReturnLabel, { orderId: "o1" }, { key: "k".repeat(32) })).code).toBe(404);
  });
});
