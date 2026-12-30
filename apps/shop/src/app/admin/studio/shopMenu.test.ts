import { describe, expect, it } from "vitest";
import { STARTING_BOOK_MENUS } from "../../../shared/shopSells";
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

  it("replaces a new shop's untouched starting menu with its own shelves, and nothing it changed or uses", () => {
    const start = { categories: [...STARTING_BOOK_MENUS[0]] };
    expect(menuFromShop(start, books).categories.map((c: any) => c.name)).toEqual(["Kitchen", "Tableware"]);
    expect(menuFromShop(start, [])).toBe(start);
    const used = [{ title: "Zine", categories: [STARTING_BOOK_MENUS[0][0]] }, ...books];
    expect(menuFromShop(start, used)).toBe(start);
    const changed = { categories: [...STARTING_BOOK_MENUS[0].slice(1)] };
    expect(menuFromShop(changed, books)).toBe(changed);
  });
});
