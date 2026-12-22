import { describe, expect, it } from "vitest";
import { matchLines } from "./slip";

const products = [
  { id: "v", title: "Round bud vase", trackInventory: true, stockLevel: 1 },
  { id: "m", title: "Studio mug", trackInventory: true, variants: [{ id: "moss", name: "Moss", stockLevel: 6 }, { id: "sand", name: "Sand", stockLevel: 9 }] },
  { id: "p", title: "Poster", trackInventory: false },
];

describe("matching a packing slip to the shop's products", () => {
  it("matches a product and the right colour by name", () => {
    const [vase, mug] = matchLines([{ name: "ROUND BUD VASE (terracotta)", qty: 12 }, { name: "Studio mug, moss", qty: 24 }], products);
    expect(vase).toMatchObject({ bookId: "v", variantId: null, now: 1 });
    expect(mug).toMatchObject({ bookId: "m", variantId: "moss", now: 6 });
  });
  it("leaves a line alone when it could be either colour, isn't counted or isn't the shop's", () => {
    for (const line of matchLines([{ name: "Studio mug", qty: 2 }, { name: "Poster", qty: 2 }, { name: "Kiln wash", qty: 1 }], products)) expect(line.bookId).toBeUndefined();
  });
});
