// A swapped size (exchanges.js) reaches the stockroom: it is the master count, so copies and money must follow the swap.
import { createRequire } from "node:module";
import { describe, expect, test } from "vitest";

const require = createRequire(import.meta.url);
const { orderFootprint } = require("./inventoryLink");

const links = { tee: { m: "inv-m", l: "inv-l" } };
const order = (quantity, lines) => ({
  items: [{ id: "tee", variantId: "m", title: "Tee", quantity, price: 20 }],
  exchanges: [{ lines }],
});
const swap = (over = {}) => ({ index: 0, id: "tee", fromVariantId: "m", toVariantId: "l", quantity: 1, restocked: 1, ...over });
const count = fp => Object.fromEntries(Object.entries(fp.books).map(([id, b]) => [id, { net: fp.net[id], sold: b.sold, restocked: b.restocked, merchCents: b.merchCents }]));

describe("exchanges in the inventory app link", () => {
  test("the only copy swapped: the old size's sale is voided and the new size takes its money", () => {
    expect(count(orderFootprint(order(1, [swap()]), links))).toEqual({
      "inv-m": { net: 0, sold: 1, restocked: 1, merchCents: 0 },
      "inv-l": { net: 1, sold: 1, restocked: 0, merchCents: 2000 },
    });
  });

  test("one of two swapped: each size keeps one copy and its share of the money", () => {
    expect(count(orderFootprint(order(2, [swap()]), links))).toEqual({
      "inv-m": { net: 1, sold: 1, restocked: 0, merchCents: 2000 },
      "inv-l": { net: 1, sold: 1, restocked: 0, merchCents: 2000 },
    });
  });

  test("a damaged return stays gone, and the replacement still leaves the shelf", () => {
    expect(count(orderFootprint(order(1, [swap({ restocked: 0 })]), links))).toEqual({
      "inv-m": { net: 1, sold: 1, restocked: 0, merchCents: 2000 },
      "inv-l": { net: 1, sold: 1, restocked: 0, merchCents: 0 },
    });
  });

  test("two sizes swapped for each other keep both copies and all the money", () => {
    const both = {
      items: [{ id: "tee", variantId: "m", title: "Tee", quantity: 1, price: 20 }, { id: "tee", variantId: "l", title: "Tee", quantity: 1, price: 20 }],
      exchanges: [{ lines: [swap(), swap({ index: 1, fromVariantId: "l", toVariantId: "m" })] }],
    };
    expect(count(orderFootprint(both, links))).toEqual({
      "inv-m": { net: 1, sold: 1, restocked: 0, merchCents: 2000 },
      "inv-l": { net: 1, sold: 1, restocked: 0, merchCents: 2000 },
    });
  });

  test("the old size is not in the stockroom: the new one still gets the money", () => {
    expect(count(orderFootprint(order(1, [swap()]), { tee: { l: "inv-l" } }))).toEqual({
      "inv-l": { net: 1, sold: 1, restocked: 0, merchCents: 2000 },
    });
  });

  test("sizes counted as one pile in the stockroom: nothing moves unless a copy was damaged", () => {
    const pooled = { tee: { m: "inv-tee", l: "inv-tee" } };
    expect(orderFootprint(order(1, [swap()]), pooled).net).toEqual({ "inv-tee": 1 });
    expect(orderFootprint(order(1, [swap({ restocked: 0 })]), pooled).net).toEqual({ "inv-tee": 2 });
  });

  test("a link changed later never moves the copy already counted for the old size", () => {
    const fp = orderFootprint(order(1, [swap()]), { tee: { m: "inv-new", l: "inv-l" } }, { "tee|m": "inv-m" });
    expect(fp.net).toEqual({ "inv-m": 0, "inv-l": 1 });
  });
});
