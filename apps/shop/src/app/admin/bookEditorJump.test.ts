import { describe, expect, it } from "vitest";
import { editorJumpList } from "./bookEditorJump";

const ids = (form: any, opts = {}) => editorJumpList(form, opts).map((i) => i.id);
const tick = (form: any, id: string, opts = {}) => editorJumpList(form, opts).find((i) => i.id === id)?.ok;

describe("the product editor's side list (sizes and colours step 11)", () => {
  it("lists the parts in the order an owner thinks", () => {
    expect(ids({}, { parcel: true })).toEqual(["photos", "name", "price", "choices", "stock", "shipping", "where", "search"]);
  });
  it("leaves out what doesn't apply: shipping for a download, sizes and stock for a gift card", () => {
    expect(ids({}, { parcel: false })).not.toContain("shipping");
    expect(ids({}, { giftCard: true, parcel: false })).toEqual(["photos", "name", "price", "where", "search"]);
  });
  it("ticks each part once it is done", () => {
    const form = { title: "Linen shirt", description: "A loose shirt in washed linen. It softens with every wash.", photos: [{ url: "a" }], retailPrice: 60, trackInventory: true, stockLevel: 3, weight: "250 g", categories: ["Shirts"], metaDescription: "Loose washed linen shirt." };
    expect(editorJumpList(form, { parcel: true }).filter((i) => i.ok === false)).toEqual([]);
    expect(tick(form, "choices")).toBeNull();
    expect(tick({ ...form, options: [{ name: "Size", values: ["S"] }] }, "choices")).toBe(true);
  });
  it("shows what is missing", () => {
    expect(tick({ title: "Mug", description: "Short." }, "name")).toBe(false);
    expect(tick({ trackInventory: true, stockLevel: 0 }, "stock")).toBe(false);
    expect(tick({ trackInventory: true, stockLevel: 0, allowBackorder: true }, "stock")).toBe(true);
    expect(tick({ variants: [{ price: 20, weight: "1 kg" }, { price: 20, notMade: true }] }, "shipping", { parcel: true })).toBe(true);
    expect(tick({ variants: [{ price: 20, weight: "" }] }, "shipping", { parcel: true })).toBe(false);
  });
});
