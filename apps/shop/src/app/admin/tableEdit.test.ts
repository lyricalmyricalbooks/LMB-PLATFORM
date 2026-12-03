import { describe, expect, it } from "vitest";
import { cellKey, planTableSave, realEdits, tableProblems, tableRows, undoEdits } from "./tableEdit";

const mug = { id: "mug", title: "Mug", kind: "other", retailPrice: 20, trackInventory: true, stockLevel: 5, weight: "400 g", categories: ["Home", "Gifts"], status: "published" };
const tee = {
  id: "tee", title: "Tee", kind: "clothing", retailPrice: 30, trackInventory: true, status: "draft",
  variants: [
    { id: "s", options: { Size: "S" }, price: 30, stockLevel: 2 },
    { id: "m", options: { Size: "M" }, price: 32, stockLevel: 0, salePrice: 25 },
    { id: "x", options: { Size: "XL" }, price: 34, notMade: true },
  ],
};
const gift = { id: "g", title: "Gift card", productType: "giftCard" };
const books = [mug, tee, gift];

describe("tableRows", () => {
  const rows = tableRows(books, { categories: ["Home", "Kitchen"] });
  it("lists products and their made combinations, not gift cards or not-made rows", () => {
    expect(rows.map((r) => r.key)).toEqual(["mug", "tee", "tee~s", "tee~m"]);
    expect(rows[2].edition).toBe("S");
  });
  it("sends per-size figures to the combination rows", () => {
    expect(rows[1].cells.price).toMatchObject({ editable: false, note: "Per size below" });
    expect(rows[1].cells.stock).toMatchObject({ editable: false, note: "2 in all" });
    expect(rows[3].cells.salePrice).toMatchObject({ value: "25", editable: true });
  });
  it("keeps stockroom-counted stock read-only and offers the site's categories", () => {
    const linked = tableRows([mug], { linked: () => true, categories: ["Kitchen"] });
    expect(linked[0].cells.stock?.editable).toBe(false);
    expect(linked[0].cells.category?.options?.map((o) => o.value)).toEqual(["", "Kitchen", "Home", "Gifts"]);
  });
});

describe("planTableSave", () => {
  const rows = tableRows(books);
  it("writes product fields, combination prices and stock separately", () => {
    const edits = {
      [cellKey("mug", "price")]: "22", [cellKey("mug", "salePrice")]: "18", [cellKey("mug", "stock")]: "9",
      [cellKey("mug", "category")]: "Gifts", [cellKey("mug", "weight")]: "450",
      [cellKey("tee~m", "price")]: "33", [cellKey("tee", "status")]: "published",
    };
    const plan = planTableSave(books, rows, edits);
    expect(plan.count).toBe(7);
    expect(plan.patches.find((p) => p.id === "mug")?.patch).toEqual({
      retailPrice: 22, isOnSale: true, salePrice: 18, categories: ["Gifts"], weight: "450 g",
    });
    const teePatch = plan.patches.find((p) => p.id === "tee")!.patch;
    expect(teePatch.status).toBe("published");
    expect(teePatch.variants.find((v: any) => v.id === "m").price).toBe(33);
    expect(teePatch.variants).toHaveLength(3);
    expect(plan.stock).toEqual([{ bookId: "mug", variantId: null, title: "Mug", edition: "", from: 5, to: 9 }]);
  });
  it("ignores a box typed back to its saved value", () => {
    expect(realEdits(rows, { [cellKey("mug", "price")]: "20" })).toEqual({});
    expect(planTableSave(books, rows, { [cellKey("mug", "price")]: " 20 " }).count).toBe(0);
  });
  it("clears a sale by turning it off", () => {
    const onSale = { ...mug, isOnSale: true, salePrice: 15 };
    const r = tableRows([onSale]);
    expect(planTableSave([onSale], r, { [cellKey("mug", "salePrice")]: "" }).patches[0].patch).toEqual({ isOnSale: false });
  });
  it("undo puts back the saved values of the changed boxes", () => {
    expect(undoEdits(rows, { [cellKey("mug", "price")]: "22", [cellKey("tee~s", "stock")]: "7" })).toEqual({
      [cellKey("mug", "price")]: "20", [cellKey("tee~s", "stock")]: "2",
    });
  });
});

describe("tableProblems", () => {
  const rows = tableRows(books);
  it("flags bad prices, stock and a sale price at or above the price", () => {
    const p = tableProblems(rows, {
      [cellKey("mug", "price")]: "-1", [cellKey("mug", "stock")]: "2.5", [cellKey("tee~s", "salePrice")]: "31",
    });
    expect(Object.keys(p).sort()).toEqual([cellKey("mug", "price"), cellKey("mug", "stock"), cellKey("tee~s", "salePrice")].sort());
  });
  it("re-checks an existing sale price when the price drops below it", () => {
    expect(Object.keys(tableProblems(rows, { [cellKey("tee~m", "price")]: "24" }))).toEqual([cellKey("tee~m", "salePrice")]);
  });
  it("won't offer Live for a product whose type needs a check", () => {
    const wine = { id: "w", title: "Red wine", kind: "other", typeId: "alcohol", status: "draft" };
    const options = tableRows([wine])[0].cells.status?.options?.map((o) => o.value);
    expect(options).not.toContain("published");
  });
});
