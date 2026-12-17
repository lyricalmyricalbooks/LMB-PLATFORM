import { expect, test } from "vitest";
import { requestedItems, returnRequestProblem } from "./returnRequests";

const order = { items: [{ id: "book", quantity: 3 }, { id: "pdf", isDigital: true, quantity: 1 }, { id: "gift", giftCard: true, quantity: 1 }] };
test("retains only physical line references and requested counts", () => {
  const valid = { index: 0, quantity: 2 };
  expect(requestedItems(order, [{ ...valid, price: 1, condition: "resellable" }])).toEqual([valid]);
  for (const bad of [[], null, [valid, valid], [null], [{ index: 1, quantity: 1 }], [{ index: 2, quantity: 1 }]]) {
    expect(requestedItems(order, bad)).toBeNull();
  }
  for (const quantity of [0, -1, 1.2, 4, "2"]) expect(requestedItems(order, [{ index: 0, quantity }])).toBeNull();
});
test("a gift card alone never opens a parcel return", () => {
  expect(returnRequestProblem({ paymentStatus: "paid", status: "delivered", items: [order.items[2]] },
    { enabled: true, windowDays: 30 })).toBe("nothing_to_return");
});
