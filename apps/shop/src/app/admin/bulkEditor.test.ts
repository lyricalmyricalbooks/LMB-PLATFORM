import { describe, it, expect } from "vitest";
import { applyBulkChanges } from "./bulkEditor";

describe("bulkEditor", () => {
  const items = [
    { id: "b1", price: 20, stock: 5, tags: ["poetry"], status: "published" },
    { id: "b2", price: 30, stock: 2, tags: [], status: "draft" },
  ];

  it("updates prices/stock/tags and captures undo snapshots", () => {
    const res = applyBulkChanges(items, { kind: "adjust_price_pct", ids: ["b1", "b2"], value: 10 });
    expect(res.changedCount).toBe(2);
    expect(res.updated[0].price).toBe(22);
    expect(res.updated[1].price).toBe(33);
    expect(res.undoSnapshot["b1"].price).toBe(20);

    const tagged = applyBulkChanges(res.updated, { kind: "add_tag", ids: ["b2"], value: "featured" });
    expect(tagged.updated[1].tags).toEqual(["featured"]);
  });

  it("rejects negative set_price or set_stock", () => {
    expect(() => applyBulkChanges(items, { kind: "set_price", ids: ["b1"], value: -5 })).toThrow();
    expect(() => applyBulkChanges(items, { kind: "set_stock", ids: ["b1"], value: -1 })).toThrow();
  });
});
