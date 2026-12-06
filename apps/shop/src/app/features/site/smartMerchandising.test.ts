import { describe, it, expect } from "vitest";
import { freeShippingProgress, frequentlyBoughtTogether, cartUpsellPicks } from "./smartMerchandising";

const catalog = [
  { id: "b1", title: "Target", price: 20, categories: ["Poetry"], authorName: "A. Poet", stock: 5 },
  { id: "b2", title: "Co-buy", price: 15, categories: ["Essays"], authorName: "B. Writer", stock: 3 },
  { id: "b3", title: "Same author", price: 18, categories: ["Poetry"], authorName: "A. Poet", stock: 4 },
  { id: "b4", title: "Sold out", price: 10, categories: ["Poetry"], authorName: "A. Poet", stock: 0 },
  { id: "b5", title: "Bridge item", price: 22, categories: ["Fiction"], authorName: "C. Novelist", stock: 8 },
];

describe("smartMerchandising", () => {
  it("calculates free shipping progress and remaining amount", () => {
    expect(freeShippingProgress(30, 50)).toEqual({ enabled: true, qualified: false, remaining: 20, percent: 60 });
    expect(freeShippingProgress(60, 50)).toEqual({ enabled: true, qualified: true, remaining: 0, percent: 100 });
    expect(freeShippingProgress(30, null)).toEqual({ enabled: false, qualified: false, remaining: 0, percent: 0 });
  });

  it("ranks frequently bought together excluding target and sold-out items", () => {
    const picks = frequentlyBoughtTogether("b1", catalog, { b1: { b2: 4, b4: 10 } }, 2);
    expect(picks.map((b) => b.id)).toEqual(["b2", "b3"]);
  });

  it("boosts items that bridge free shipping threshold in cartUpsellPicks", () => {
    const picks = cartUpsellPicks([{ id: "b1" }], catalog, {}, 20, 2);
    expect(picks[0].id).toBe("b5");
    expect(picks.every((p) => p.id !== "b1" && p.id !== "b4")).toBe(true);
  });
});
