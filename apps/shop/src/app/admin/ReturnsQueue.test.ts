import { printableOf } from "./shipStation";
import { expect, test } from "vitest";
import { returnQueue, returnStage } from "./ReturnsQueue";

test("separates exchanges, refunds and closed legacy requests", () => {
  expect(returnStage({ returnProgress: { state: "completed" }, exchanges: [{}] })).toBe("exchanged");
  expect(returnStage({ returnProgress: { state: "completed" } })).toBe("completed");
  expect(returnStage({ customerRequest: { type: "return", status: "handled" } })).toBe("closed");
  expect(returnStage({ customerRequest: { type: "cancel", status: "open" } })).toBeNull();
});

test("prioritizes oldest actionable return and respects test visibility and search", () => {
  const orders = [
    { id: "waiting", returnProgress: { state: "approved", updatedAt: "2026-01-01" } },
    { id: "new", customerRequest: { type: "return", status: "open", createdAt: "2026-03-01" } },
    { id: "old", customer: { name: "Rosa" }, returnProgress: { state: "received", updatedAt: "2026-02-01" } },
    { id: "demo", isTest: true, returnProgress: { state: "inspected" } },
    { id: "other" },
  ];
  expect(returnQueue(orders, false).map(row => row.order.id)).toEqual(["old", "new", "waiting"]);
  expect(returnQueue(orders, true)).toHaveLength(4);
  expect(returnQueue(orders, false, "rosa").map(row => row.order.id)).toEqual(["old"]);
});

test("puts cancellation holds first and restores print eligibility after review", () => {
  const pending = { id: "a", paymentStatus: "paid", customerRequest: { type: "cancel", status: "open", createdAt: "2026-03-02" } };
  const handled = { ...pending, id: "b", customerRequest: { ...pending.customerRequest, status: "handled", handledAt: "2026-03-05" } };
  const orders = [handled, { id: "c", returnProgress: { state: "received", updatedAt: "2026-01-01" } }, pending];
  const rows = returnQueue(orders, false);
  expect(rows.map(row => row.stage)).toEqual(["cancelRequested", "received", "cancelHandled"]);
  expect(rows[2].time).toBe(Date.parse("2026-03-05"));
  expect(printableOf(orders, new Set(["a", "b"]))).toEqual([handled]);
});
