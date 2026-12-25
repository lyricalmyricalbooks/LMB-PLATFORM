import { describe, expect, it } from "vitest";
import { orderHistory, paymentWord } from "./orderHistoryRules";
import { rowAct } from "./orderBoard";
import { addressKey, packingKey } from "./fulfillment";

describe("what happened to an order", () => {
  it("puts steps, notes and emails in one list, the newest first", () => {
    const rows = orderHistory(
      { activity: [{ type: "event", message: "Paid", createdAt: "2026-12-01T10:00:00Z" }], operations: { activity: [{ type: "note", message: "Gift wrap", createdAt: "2026-12-02T10:00:00Z" }] } },
      [{ id: "e", at: "2026-12-01T12:00:00Z", subject: "Confirmed", to: "a@example.com", status: "failed", error: "No such address" }, { id: "f", at: "2026-12-03T12:00:00Z", subject: "Sent", status: "sent" }]);
    expect(rows.map((r) => r.words)).toEqual(["Sent", "Gift wrap", "Confirmed", "Paid"]);
    expect(rows[2]).toMatchObject({ kind: "email", trouble: "Failed", why: "No such address" });
    expect(rows[0].trouble).toBeUndefined();
    expect(orderHistory(null, [])).toEqual([]);
  });
  it("says the payment in plain words", () => {
    expect(["pending", "refund_pending", "paid", "on_hold"].map((s) => paymentWord({ paymentStatus: s }))).toEqual(["Waiting on payment", "Refund on its way", "Paid", "On hold"]);
    expect(paymentWord({ status: "cancelled", paymentStatus: "unpaid" })).toBe("Cancelled");
  });
});

describe("the button on an order's row", () => {
  const base = (more: any = {}) => {
    const o: any = { id: "o", paymentStatus: "paid", status: "paid", items: [{ id: "a", title: "Mug", quantity: 2 }, { id: "b", title: "Bowl", quantity: 1 }], customer: { name: "Ada", address: { street: "1 Main", city: "Toronto", state: "ON", zip: "M6G 3H1", country: "CA" } }, ...more };
    return { ...o, operations: { addressReviewed: addressKey(o), ...more.operations } };
  };
  it("follows the order's own next step", () => {
    const o = base();
    expect(rowAct(o)).toEqual({ label: "Mark packed", act: "pack" });
    expect(rowAct({ ...o, operations: {} })).toEqual({ label: "Check address", act: "open" });
    const packed = { ...o, status: "packed", operations: { ...o.operations, packed: packingKey(o) } };
    expect(rowAct(packed)).toEqual({ label: "Buy label", act: "label" });
    expect(rowAct({ ...packed, labelUrl: "https://label.example" })).toEqual({ label: "Mark shipped", act: "ship" });
    // eBay and Amazon are told the tracking, which is asked for on the order itself.
    expect(rowAct({ ...packed, labelUrl: "https://label.example", paymentMethod: "eBay", marketplace: { place: "ebay" } })?.act).toBe("open");
    // A test label carries no parcel: it opens the order, never ships.
    expect(rowAct({ ...packed, labelUrl: "https://label.example", operations: { ...packed.operations, labelTest: true } })?.act).toBe("open");
  });
  it("offers nothing on unpaid, test, held or finished orders", () => {
    expect(rowAct(base({ paymentStatus: "pending" }))).toBeNull();
    expect(rowAct(base({ isTest: true }))).toBeNull();
    expect(rowAct(base({ operations: { hold: { reason: "x" } } }))).toBeNull();
    expect(rowAct(base({ status: "completed", fulfillmentStatus: "delivered" }))).toBeNull();
  });
});
