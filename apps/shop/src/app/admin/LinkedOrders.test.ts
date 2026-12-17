import { expect, test } from "vitest";
import { linkedOrders } from "./LinkedOrders";
import { batchOf } from "./shipStation";
const parent = { id: "a", paymentStatus: "paid", items: [{ title: "Cup", quantity: 1 }] };
const child = { ...parent, id: "b", shipsWith: "a" };

test("groups only outstanding additions and separates test data", () => {
  expect(linkedOrders([parent, child], false)[0]).toEqual({ parent, child, reason: "ready" });
  expect(linkedOrders([parent, { ...child, isTest: true }], false)).toEqual([]);
  expect(linkedOrders([parent, { ...child, isTest: true }], true)[0]).toMatchObject({ parent: null, reason: "missing" });
  for (const status of ["cancelled", "completed", "shipped"]) expect(linkedOrders([parent, { ...child, status }], false)).toEqual([]);
});

test("surfaces late payments, blocked originals and requests before ready orders", () => {
  const closed = { ...parent, id: "closed", shippedAt: "2026-01-01" };
  const late = { ...child, id: "late", shipsWith: closed.id };
  const held = { ...child, id: "held", customerRequest: { status: "open" } };
  expect(linkedOrders([parent, child, closed, late, held], false).map(row => row.reason)).toEqual(["late", "hold", "ready"]);
  expect(linkedOrders([{ ...parent, operations: { hold: "review" } }, child], false)[0].reason).toBe("parent");
});

test("payment link expiry changes the review state", () => {
  const rows = [parent, { ...child, paymentStatus: "unpaid", paymentLink: { expiresAt: "2026-02-01" } }];
  expect(linkedOrders(rows, false, Date.parse("2026-01-01"))[0].reason).toBe("waiting");
  expect(linkedOrders(rows, false, Date.parse("2026-02-01"))[0].reason).toBe("expired");
});

test("bulk packing cannot send an addition separately", () => {
  for (const kind of ["pack", "ship"] as const) expect(batchOf([child], new Set(["b"]), kind)).toEqual({ act: [], skipped: 1 });
});
