import { describe, expect, it } from "vitest";
import { addShopPiece, applyShopPieceAction, moveShopPiece, moveShopPieceBefore, photoShape, pricePlace, productsInRow, reorderShopPieces, shopLook, shopPieceActions, shopPieceHidden, shopPieceList, toggleShopPiece, writeShopPieces } from "./shopPagePieces";
import { partPieces } from "./partPieces";
import { PIECE_SETTINGS } from "./productPieces";
import { shopSettingsId } from "./shopPagePieces";

const ids = (list: any[]) => list.map(p => p.id);
const hidden = (d: any, id: string) => shopPieceHidden(shopLook(d), shopPieceList(d).find(p => p.id === id)!);
const start = shopPieceList({});

describe("Products on the shop page, in Studio", () => {
  it("moves the title and the buttons past each other and past the owner's notes, never into the products", () => {
    expect(ids(moveShopPiece(start, "title", 1))).toEqual(["categories", "title", "filter", "cards", "more"]);
    expect(moveShopPiece(start, "categories", 1)).toBe(start);
    for (const id of ["filter", "cards", "more"]) for (const by of [1, -1] as const) expect(moveShopPiece(start, id, by)).toBe(start);
  });
  it("a note goes right above the products and can go below them", () => {
    const { list, id } = addShopPiece(start, "text");
    expect(ids(list)).toEqual(["title", "categories", id, "filter", "cards", "more"]);
    expect(ids(moveShopPiece(list, id, 1))).toEqual(["title", "categories", "filter", "cards", "more", id]);
    expect(ids(moveShopPieceBefore(list, id, "title"))[0]).toBe(id);
    expect(ids(reorderShopPieces(list, ["filter", id, "title", "categories", "cards", "more"]))).toEqual([id, "title", "categories", "filter", "cards", "more"]);
    expect(addShopPiece(list, "text").id).not.toBe(id);
  });
  it("hides and shows each piece through the one switch it has, and the products never", () => {
    for (const from of [{ showShopFilterBar: true }, { showCategoryChips: true }, { showShopFilterBar: true, showCategoryChips: true }]) {
      const off = toggleShopPiece(from, "categories");
      expect(hidden(off, "categories")).toBe(true);
      const on = shopLook(toggleShopPiece(off, "categories"));
      expect({ bar: Boolean(on.showShopFilterBar), chips: Boolean(on.showCategoryChips) }).toEqual({ bar: Boolean((from as any).showShopFilterBar), chips: Boolean((from as any).showCategoryChips) });
    }
    for (const id of ["title", "filter", "more"]) {
      const once = toggleShopPiece({}, id);
      expect(hidden(once, id)).toBe(!hidden({}, id));
      expect(hidden(toggleShopPiece(once, id), id)).toBe(hidden({}, id));
    }
    const d = {};
    expect(toggleShopPiece(d, "cards")).toBe(d);
    expect(applyShopPieceAction(d, "cards", "hide")).toBe(d);
  });
  it("only the owner's own pieces can be copied or removed", () => {
    for (const p of start) {
      expect(shopPieceActions({}, p.id)!.locked).toEqual(expect.arrayContaining(["duplicate", "delete"]));
      expect(applyShopPieceAction({}, p.id, "delete")).toEqual({});
    }
    const made = addShopPiece(start, "collapsible"), d = writeShopPieces({}, made.list);
    const twice = shopPieceList(applyShopPieceAction(d, made.id, "duplicate"));
    expect(twice.filter(p => p.type === "collapsible")).toHaveLength(2);
    expect(new Set(ids(twice)).size).toBe(twice.length);
    expect(ids(shopPieceList(applyShopPieceAction(d, made.id, "delete")))).toEqual(ids(start));
  });
  it("the canvas and the panel move the same list", () => {
    const parts = partPieces({}, "ShopMainSection", "storefront");
    expect(parts.ids).toEqual(ids(start));
    expect(ids(shopPieceList(parts.act("title", "down")))).toEqual(ids(moveShopPiece(start, "title", 1)));
    expect(parts.name("cards")).toBe("Product cards");
    expect(partPieces({}, "ProductMainSection", "productPage").has("photos")).toBe(true);
  });
  it("every piece has its own settings", () => {
    for (const p of [undefined, ...start]) expect(PIECE_SETTINGS[shopSettingsId(p?.type)], p?.type || "main").toBeTruthy();
  });
  it("says what the cards are now, and marks none when it is neither", () => {
    expect([photoShape({ imageAspectRatio: "1:1" }), photoShape({ imageAspectRatio: "3:4" }), photoShape({ imageAspectRatio: "4:3" }), photoShape({ imageAspectRatio: "1:1", catalogImageFit: "contain" })]).toEqual(["square", "tall", null, "taken"]);
    expect([pricePlace({}), pricePlace({ cardDesign: "caption" }), pricePlace({ cardDesign: "caption", cardPriceLayout: "beside" })]).toEqual(["beside", "below", "beside"]);
    expect([productsInRow({ productColumnsDesktop: 5 }), productsInRow({ productColumnsDesktop: 99 })]).toEqual([5, 6]);
  });
});
