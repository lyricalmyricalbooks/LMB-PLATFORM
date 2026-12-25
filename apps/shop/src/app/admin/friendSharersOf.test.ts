import { expect, it } from "vitest";
import { sharerCards, sharersOf } from "./friendSharersOf";

const order = (id: string, code: string, total: number, more: object = {}) => ({ id, referralCode: code, total, paymentStatus: "paid", createdAt: `2026-12-0${id}`, referralReward: { cardId: `card-${id}`, minor: 500 }, ...more });

it("gathers the friends by whose link brought them, the best sharer first", () => {
  const orders = [order("1", "REF-A", 20), order("2", "REF-B", 90), order("3", "REF-A", 30.5), order("4", "REF-B", 99, { paymentStatus: "refunded" }), order("5", "REF-C", 9, { isTest: true }), order("6", "", 9)];
  expect(sharerCards(orders)).toEqual([{ code: "REF-A", cardId: "card-1" }, { code: "REF-B", cardId: "card-2" }]);
  const sharers = sharersOf(orders, { "REF-A": "ann@example.com" }, new Map([["ann@example.com", "Ann Lee"]]));
  expect(sharers.map((s) => [s.name, s.sold, s.earned, s.orders.map((o) => o.id)])).toEqual([["Ann Lee", 50.5, 10, ["3", "1"]], ["A customer", 90, 5, ["2"]]]);
});
