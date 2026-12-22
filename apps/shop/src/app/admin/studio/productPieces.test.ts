import { describe, expect, it } from "vitest";
import { addPiece, applyPieceAction, findPiece, layoutSettings, movePiece, movePieceBefore, photoLayout, PHOTO_LAYOUTS, pieceActions, pieceList, pieceName, pieceRows, PIECE_SETTINGS, reorderPieces } from "./productPieces";
import { pieceCopy, pieceTabs } from "./pieceTabs";
import { STYLE_GROUPS } from "./styleSchema";
import { BUILT_IN_BLOCKS, CUSTOM_BLOCKS } from "../../features/site/productBlocks";
import { productPageLayoutCss } from "../../features/site/productPageStyle";
import { REGION_GROUPS } from "../../features/site/storefrontRegions";

const list = () => pieceList({}, "productPage");
const types = (l: { type: string }[]) => l.map(b => b.type);

describe("the pieces of Photos and buying", () => {
  it("lists the everyday pieces in page order and keeps the ones only some products have out of the way", () => {
    expect(types(pieceRows(list(), true))).toEqual(["tag", "heading", "price", "divider", "formats", "buy", "divider"]);
    expect(types(pieceRows(list(), false)).at(-1)).toBe("details");
  });
  it("keeps every piece of the saved list through any move", () => {
    const before = [...types(list())].sort();
    for (const id of list().map(b => b.id)) for (const by of [1, -1] as const) expect([...types(movePiece(list(), id, by, true))].sort(), `${id} ${by}`).toEqual(before);
    expect([...types(reorderPieces(list(), ["buy"]))].sort()).toEqual(before);
  });
  it("moves the extras and the sign-up box with Add to bag", () => {
    const up = types(movePiece(list(), "buy", -1, true)), i = up.indexOf("buy");
    expect(up.indexOf("addOns")).toBeLessThan(i);
    expect(up[i + 1]).toBe("backInStock");
    expect(up.indexOf("formats")).toBeGreaterThan(i);
  });
  it("drops a piece right before the one it was dropped on, never around details that sit on their own", () => {
    expect(types(pieceRows(movePieceBefore(list(), "price", "heading", true), true)).slice(0, 3)).toEqual(["tag", "price", "heading"]);
    const l = list();
    expect(movePieceBefore(l, "price", "details", true)).toBe(l);
  });
  it("says what each piece may do: the title and Add to bag always show, only added pieces can be copied or removed", () => {
    expect(pieceActions(list(), "buy", true)?.locked).toEqual(["duplicate", "delete", "hide"]);
    expect(pieceActions(list(), "tag", true)).toMatchObject({ up: false, down: true, locked: ["duplicate", "delete"] });
    expect(pieceActions(list(), "photos", true)).toBeNull();
    expect(pieceActions(list(), "details", true)).toBeNull();
    const l = list();
    for (const action of ["hide", "delete", "duplicate"]) expect(applyPieceAction(l, "buy", action, true)).toBe(l);
    expect(applyPieceAction(l, "tag", "hide", true).find(b => b.type === "tag")?.hidden).toBe(true);
  });
  it("adds a piece under Add to bag, and copies and removes it", () => {
    const made = addPiece(list(), "text");
    expect(types(pieceRows(made.list, true)).slice(-3)).toEqual(["buy", "text", "divider"]);
    const two = applyPieceAction(made.list, made.id, "duplicate", true);
    expect(two.filter(b => b.type === "text")).toHaveLength(2);
    expect(new Set(two.map(b => b.id)).size).toBe(two.length);
    expect(applyPieceAction(two, made.id, "delete", true).filter(b => b.type === "text")).toHaveLength(1);
  });
  it("finds the description under the name the page gives it, whatever its saved id", () => {
    expect(findPiece([{ id: "details-4", type: "details" }] as any, "details")?.id).toBe("details-4");
    expect(findPiece(list(), "nope")).toBeUndefined();
  });
  it("gives every piece a plain name and settings of its own", () => {
    for (const type of [...BUILT_IN_BLOCKS.map(b => b.type), ...CUSTOM_BLOCKS.map(b => b.type), "divider", "photos"]) {
      expect(pieceName(type), type).not.toBe("Piece");
      expect(PIECE_SETTINGS[type], type).toBeDefined();
    }
    expect(pieceName("formats", true)).toBe("Editions and formats");
  });
});

describe("the four layouts", () => {
  it("each reads back as itself, from whichever design came before", () => {
    for (const from of [{}, { pdpLayout: "hero" }, { pdpLayout: "editorial" }, { pdpLayout: "split" }, { productImageLayout: "stack", productContentPosition: "left" }, { productContentPosition: "below" }])
      for (const { id } of PHOTO_LAYOUTS) expect(photoLayout({ ...from, ...layoutSettings(from, id) }), `${JSON.stringify(from)} ${id}`).toBe(id);
  });
  it("a design with an arrangement of its own shows none of them as chosen", () => expect(photoLayout({ pdpLayout: "editorial" })).toBeNull());
  it("the big photo on top puts a two-column design's columns aside", () => {
    expect(productPageLayoutCss({ pdpLayout: "open" })).toContain("1.6fr");
    expect(productPageLayoutCss({ pdpLayout: "open", productContentPosition: "below" })).not.toContain("1.6fr");
  });
});

describe("the settings behind a piece", () => {
  const known = new Set(STYLE_GROUPS.flatMap(g => g.fields.map(f => f.key)));
  const regions = new Set(REGION_GROUPS.flatMap(g => g.regions.map(r => r.id)));
  it("every setting named is one Studio has", () => {
    for (const [id, spec] of Object.entries(PIECE_SETTINGS)) {
      expect(spec.first.filter(k => !known.has(k)), id).toEqual([]);
      if (spec.region) expect(regions.has(spec.region), spec.region).toBe(true);
    }
  });
  it("shows each setting once: the first ones never come back under More choices", () => {
    for (const id of Object.keys(PIECE_SETTINGS)) {
      const { tabs, first } = pieceTabs(id, "desktop", {});
      const keys = [...first, ...tabs.style, ...tabs.layout, ...tabs.visibility].map(x => x.field.key);
      expect(keys.length, id).toBe(new Set(keys).size);
    }
  });
  it("starts with short names", () => {
    for (const id of Object.keys(PIECE_SETTINGS)) for (const x of pieceTabs(id, "desktop", {}).first) expect(x.field.label.length, x.field.key).toBeLessThan(40);
  });
  it("a piece only some products have lists its own words even when the previewed product doesn't show it", () => {
    for (const id of ["boxSet", "addOns", "giftCard", "backInStock"]) {
      const { tabs, first } = pieceTabs(id, "desktop", {});
      expect(pieceCopy(id, {}, "").length, id).toBeGreaterThan(0);
      expect(first.length + tabs.style.length + tabs.layout.length, id).toBeGreaterThan(0);
    }
    expect(pieceCopy("boxSet", {}, "").map(f => f.key)).toEqual(["pdpBoxSetHeading", "pdpBoxSetQty", "pdpBoxSetEdition"]);
  });
  it("offers the Add to bag words once, without the shop page's button", () => {
    const keys = pieceCopy("buy", {}, "ADD TO BAG").map(f => f.key);
    expect(keys).toContain("addToBagLabel");
    expect(keys).not.toContain("quickAddButton");
  });
});
