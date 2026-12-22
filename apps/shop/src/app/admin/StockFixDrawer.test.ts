import { describe, expect, it } from "vitest";
import { stockTargets } from "./StockFixDrawer";

describe("stockTargets", () => {
  it("counts an ordinary line as itself, with its edition", () => {
    expect(stockTargets({ id: "a", variantId: "hc", quantity: 2 })).toEqual([{ bookId: "a", variantId: "hc", quantity: 2 }]);
  });
  it("counts a box set as the things inside it, times the sets ordered", () => {
    expect(stockTargets({ id: "set", quantity: 2, components: [{ id: "a", quantity: 1 }, { id: "b", variantId: "v", quantity: 3 }] })).toEqual([
      { bookId: "a", variantId: null, quantity: 2 },
      { bookId: "b", variantId: "v", quantity: 6 },
    ]);
  });
  it("has nothing to count for a line with no product", () => {
    expect(stockTargets({ title: "Custom line" })).toEqual([]);
  });
});
