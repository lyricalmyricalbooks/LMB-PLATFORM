import { describe, expect, it } from "vitest";
import { categoriesFromProducts, menuFromShop } from "./shopMenu";

describe("menu filled from what the shop has", () => {
  const books = [
    { title: "Mug", categories: ["Kitchen", "Featured"] },
    { title: "Plate", categories: ["Kitchen", "Tableware"] },
    { title: "Example", categories: ["Sample shelf"], isExample: true },
  ];

  it("takes the shop's own product tags as menu categories, never examples or Featured", () => {
    expect(categoriesFromProducts(books).map((c) => [c.id, c.name])).toEqual([["cat-kitchen", "Kitchen"], ["cat-tableware", "Tableware"]]);
  });

  it("keeps a shop's own categories, fills an empty menu, and gives a shop with none the Shop link", () => {
    const own = { categories: [{ id: "x", name: "Mine" }] };
    expect(menuFromShop(own, books)).toBe(own);
    expect(menuFromShop({}, books).categories).toHaveLength(2);
    expect(menuFromShop({}, [{ title: "Bare" }])).toEqual({ navShopLink: "link" });
    expect(menuFromShop({ navShopLink: "menu" }, [])).toEqual({ navShopLink: "menu" });
  });
});
