import { packingStatus } from "./packingStatus";
import { describe, expect, it, test } from "vitest";
import { packingBatch, packingSlipHtml, shopAddressLines } from "./orderPrint";

const order = { orderId: "LM-9", customer: { name: "Sam", address: { street: "1 Main", city: "Toronto", state: "ON", zip: "M1M1M1", country: "CA" } }, items: [{ title: "Book", quantity: 1, format: "Paperback" }], orderNote: "Happy birthday <3" };

test("packing slip carries the shop, its return address, a thank-you and the gift message (escaped)", () => {
  const html = packingSlipHtml(order, { name: "Your Press", location: { street: "9 Press Rd", city: "Toronto", state: "ON", zip: "M2M2M2", country: "Canada" } });
  expect(html).toContain("Your Press");
  expect(html).toContain("9 Press Rd");
  expect(html).toContain("Return address");
  expect(html).toContain("Thank you for your order from Your Press!");
  expect(html).toContain("Happy birthday &lt;3");
  expect(html).not.toContain("<3");
});

test("a trade order's slip carries the buyer's own order number (escaped), and other slips say nothing of it", () => {
  const html = packingSlipHtml({ ...order, poNumber: "HG-<2041>" });
  expect(html).toContain("Your order number");
  expect(html).toContain("HG-&lt;2041&gt;");
  expect(packingSlipHtml(order)).not.toContain("Your order number");
});

test("no settings: still a plain slip", () => {
  expect(packingSlipHtml({ ...order, orderNote: "" })).not.toContain("Return address");
  expect(shopAddressLines({})).toEqual([]);
});

describe("items added later on the packing slip (plan 24.6)", () => {
  const first = { id: "o1", orderId: "AB-1", customer: { name: "Robin", address: {} }, items: [{ id: "a", title: "Salt Hours", quantity: 1 }] };
  it("prints paid added items to pack in the same parcel, and warns about unpaid ones", () => {
    const paid = { id: "o2", orderId: "ADD-1", paymentStatus: "paid", items: [{ id: "b", title: "Night Songs", quantity: 2 }] };
    const open = { id: "o3", orderId: "ADD-2", paymentStatus: "unpaid", status: "pending_payment", items: [{ id: "c", title: "Paper Weather", quantity: 1 }] };
    const closed = { ...open, id: "o4", status: "cancelled" };
    const html = packingSlipHtml(first, {}, [paid, open, closed]);
    expect(html).toContain("Added later (ADD-1), pack in this parcel");
    expect(html).toContain("Night Songs");
    expect(html).not.toContain("Paper Weather");
    expect(html).toContain("One more order of added items is waiting for payment");
    expect(packingSlipHtml(first)).not.toContain("Added later");
  });
});

test("a shop that sells no books gets its own column heading; a books shop's slip is unchanged", () => {
  const added = [{ id: "o2", orderId: "ADD-1", paymentStatus: "paid", items: [{ id: "b", title: "Tee", quantity: 1 }] }];
  const books = packingSlipHtml(order, {}, added);
  expect(books).toContain(">Book / edition · LM-9</th>");
  const goods = packingSlipHtml(order, { goods: true }, added);
  expect(goods).not.toContain("Book / edition");
  expect(goods.match(/>Item \/ option · [A-Z]+-\d+<\/th>/g)?.length).toBe(2);
});

test("one combined slip and one pick per item even when both orders are selected", async () => {
  const parent = { ...order, id: "parent", paymentStatus: "paid" };
  const child = { id: "extra", shipsWith: "parent", paymentStatus: "paid", items: [{ title: "Café", quantity: 2 }] };
  const held = { ...child, id: "held", operations: { hold: "Review" } };
  const cancelled = { ...child, id: "cancel", customerRequest: { status: "open" } };
  const batch = await packingBatch([child, parent], async ids => {
    expect(ids).toEqual(["parent"]);
    return [child, child, held, cancelled, { ...child, id: "test", isTest: true }];
  });
  expect(batch.roots).toEqual([parent]);
  expect(batch.picks.map(o => o.id)).toEqual(["parent", "extra"]);
  const html = packingSlipHtml(parent, { fr: true }, batch.added.parent);
  expect(html.match(/Café/g)).toHaveLength(1);
  expect(html).toContain("Ajouts exclus de ce colis (2)");
  expect(html).toContain("Quantité");
  expect(html).toContain("Bon de préparation");
});

test("incomplete groups and unavailable lookups stop printing", async () => {
  const selected = [{ id: "parent" }, { id: "extra", shipsWith: "parent" }];
  await expect(packingBatch(selected, async () => [])).rejects.toThrow("group changed");
  await expect(packingBatch(selected, async () => { throw new Error("offline"); })).rejects.toThrow("offline");
});

test("added order states distinguish expiry, open requests, sent and removed quantities", () => {
  const paid = { ...order, paymentStatus: "paid" };
  expect(packingStatus(paid)).toBe("ready");
  expect(packingStatus({ ...paid, paymentStatus: "unpaid", paymentLink: { expiresAt: "2025-01-01" } }, Date.parse("2026-01-01"))).toBe("expired");
  expect(packingStatus({ ...paid, customerRequest: { status: "open" } })).toBe("request");
  expect(packingStatus({ ...paid, fulfillmentStatus: "shipped" })).toBe("sent");
  expect(packingStatus({ ...paid, partialRestockedItems: [{ index: 0, quantity: 1 }] })).toBe("empty");
  expect(packingStatus({ ...paid, paymentStatus: "refund_pending" })).toBe("closed");
});

test("already sent parent never instructs staff to pack a late addition", async () => {
  const parent = { ...order, id: "parent", paymentStatus: "paid", fulfillmentStatus: "shipped" };
  const child = { ...order, id: "extra", shipsWith: "parent", paymentStatus: "paid" };
  const batch = await packingBatch([parent], async () => [child]);
  expect(batch.picks).toEqual([parent]);
  expect(packingSlipHtml(parent, {}, [child])).not.toContain("pack in this parcel");
});

it("greets the person receiving a gift, prints the message and drops the buyer's thank-you", () => {
  const html = packingSlipHtml({ ...order, orderNote: "", gift: true, giftMessage: "Love, <Ann>" }, { name: "Moth Press" });
  expect(html).toContain("A present for Sam.");
  expect(html).toContain("Love, &lt;Ann&gt;");
  expect(html).not.toContain("Thank you for your order");
});
