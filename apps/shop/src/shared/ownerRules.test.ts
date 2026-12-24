import { expect, test } from "vitest";
import { cleanOwnerRules, countsForRules, goesAbroad, NO_RULES, ranOut, ruleMatches, soldOutStep } from "./ownerRules";

const order = (extra: any = {}) => ({ paymentStatus: "paid", total: 120, items: [{ title: "Mug", quantity: 1 }], customer: { email: "ana@example.com", address: { country: "Canada" } }, ...extra });

test("nothing is on until the owner says so, and odd values fall back to the ready-made rule", () => {
  expect(cleanOwnerRules(null)).toEqual(NO_RULES);
  expect(cleanOwnerRules({ big: { on: "yes", amount: -4, mark: "  " }, regular: { on: true, times: 1, group: "  Good   friends " }, late: { on: true, days: 99 } }))
    .toEqual({ ...NO_RULES, regular: { on: true, times: 3, group: "Good friends" }, late: { on: true, days: 3 } });
  expect(cleanOwnerRules({ big: { amount: 49.999, email: false } }).big).toEqual({ on: false, amount: 50, mark: "Big order", email: false });
});

test("only real paid orders count", () => {
  expect(countsForRules(order())).toBe(true);
  for (const extra of [{ isTest: true }, { sandboxPayment: true }, { source: "import" }, { paymentStatus: "unpaid" }]) expect(countsForRules(order(extra))).toBe(false);
});

test("each order rule matches what its sentence says", () => {
  const at = (id: any, o: any, earlier = 0) => ruleMatches(id, o, NO_RULES, { earlier, home: "CA" });
  expect([at("big", order({ total: 200 })), at("big", order({ total: 200.01 }))]).toEqual([false, true]);
  expect([at("first", order()), at("first", order(), 1), at("first", order({ customer: {} }))]).toEqual([true, false, false]);
  expect([1, 2, 3].map((n) => at("regular", order(), n))).toEqual([false, true, false]);
  expect(at("abroad", order())).toBe(false);
  expect(at("abroad", order({ customer: { address: { country: "France" } } }))).toBe(true);
});

test("a pick-up, a file or an unknown country never counts as leaving the country", () => {
  const there = { customer: { address: { country: "FR" } } };
  expect(goesAbroad(order({ ...there, fulfillmentSelection: { method: "pickup" } }), "CA")).toBe(false);
  expect(goesAbroad(order({ ...there, items: [{ title: "Guide", digital: true }] }), "CA")).toBe(false);
  expect(goesAbroad(order({ customer: { address: {} } }), "CA")).toBe(false);
});

test("sold out means every edition ran out, and never something that isn't counted", () => {
  const mug = { trackInventory: true, stockLevel: 0 };
  expect(ranOut(mug)).toBe(true);
  expect(ranOut({ trackInventory: true, stockLevel: 0, variants: [{ id: "s", stock: 0 }, { id: "m", stock: 2 }] })).toBe(false);
  expect(ranOut({ trackInventory: true, stockLevel: 5, variants: [{ id: "s", stock: 0 }, { id: "m", stockLevel: 0 }] })).toBe(true);
  for (const extra of [{ trackInventory: false }, { allowBackorder: true }, { comingSoon: true }, { digital: true }, { productType: "giftCard" }, { variants: [{ id: "pdf", name: "PDF", stock: 0 }] }]) expect(ranOut({ ...mug, ...extra })).toBe(false);
});

test("a product is hidden once, comes back with stock, and the owner's own choice wins", () => {
  const some = { status: "published", trackInventory: true, stockLevel: 1 }, none = { ...some, stockLevel: 0 };
  expect(soldOutStep(some, none, true)).toBe("hide");
  expect(soldOutStep(some, none, false)).toBeNull();
  expect(soldOutStep(none, none, true)).toBeNull();
  const hidden = { ...none, status: "draft", hiddenSoldOut: "2027-01-02" };
  expect(soldOutStep(none, hidden, true)).toBeNull();
  // Even with the rule off again, nothing stays hidden once it is back.
  expect(soldOutStep(hidden, { ...hidden, stockLevel: 4 }, false)).toBe("show");
  expect(soldOutStep(hidden, { ...hidden, status: "published" }, true)).toBe("forget");
  expect(soldOutStep(hidden, { ...hidden, status: "archived", stockLevel: 4 }, true)).toBe("forget");
});
