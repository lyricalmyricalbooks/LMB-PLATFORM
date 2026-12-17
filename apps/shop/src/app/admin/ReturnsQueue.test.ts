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
