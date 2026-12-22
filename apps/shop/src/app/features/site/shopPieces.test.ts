import { describe, expect, it } from "vitest";
import { DEFAULT_SHOP_PIECES, MAX_SHOP_PIECES, shopPieces } from "./shopPieces";
import { createAlternate } from "./templateAlternates";
import { designWithShopParts, shopPageSections, showOnOf } from "./pageParts";
import { DESIGN_FORMAT, upgradeDesign } from "./designFormat";
import { normalizeDesign } from "../../admin/studio/studioModel";
import { cardPriceLayoutCss } from "./cardTypography";

const own = (id: string, settings: any = {}) => ({ id, type: "RichTextSection", visible: true, settings });
const ids = (list: any[]) => list.map(s => s.id);
const order = (list: any[]) => shopPieces({ shopPieces: list.map(id => ({ id, type: id.split("-")[0] })) }).map(p => p.id);

describe("the pieces of the shop page's products", () => {
  it("are the page as it always was until the owner arranges them", () => {
    for (const saved of [undefined, null, [], "x"]) expect(shopPieces({ shopPieces: saved })).toBe(DEFAULT_SHOP_PIECES);
  });
  it("keep the filter with the products, and the title and buttons above them, whatever was saved", () => {
    expect(order(["categories", "title", "filter", "cards", "more"])).toEqual(["categories", "title", "filter", "cards", "more"]);
    expect(order(["cards", "text-1", "filter", "title"])).toEqual(["title", "categories", "filter", "cards", "more", "text-1"]);
    expect(order(["text-1", "more", "filter", "divider-1", "cards", "text-2"])).toEqual(["title", "categories", "text-1", "divider-1", "filter", "cards", "more", "text-2"]);
  });
  it("drop unknown and doubled pieces, never hide the products, and stop at the limit", () => {
    const list = shopPieces({ shopPieces: [{ type: "title", hidden: true }, { type: "title" }, { type: "script" }, null, { type: "cards", hidden: true }, { type: "text", settings: "bad" }] });
    expect(list.filter(p => p.type === "title")).toEqual([{ id: "title", type: "title", hidden: true }]);
    expect(list.find(p => p.type === "cards")).toEqual({ id: "cards", type: "cards" });
    expect(list.some(p => (p.type as string) === "script")).toBe(false);
    expect(shopPieces({ shopPieces: Array.from({ length: 80 }, (_, i) => ({ id: `text-${i}`, type: "text" })) }).length).toBeLessThanOrEqual(MAX_SHOP_PIECES + DEFAULT_SHOP_PIECES.length);
  });
});

describe("the shop page's sections, shared with the category pages", () => {
  it("an older design keeps its shop sections above the products on the shop page only, and its category sections on categories only", () => {
    const d = designWithShopParts({ storefront: { sections: [own("a")] }, collectionPage: { sections: [own("c")], productColumnsDesktop: 3 } });
    expect(ids(shopPageSections(d, "storefront", "shop"))).toEqual(["a", "shop-main"]);
    expect(ids(shopPageSections(d, "collectionPage", "category"))).toEqual(["c", "shop-main"]);
    expect(d.collectionPage).toEqual({ productColumnsDesktop: 3 });
    expect(designWithShopParts(d)).toBe(d);
  });
  it("shows a section where the owner says", () => {
    const d = designWithShopParts({ storefront: { sections: [own("shop"), own("both", { showOn: "all" }), own("cats", { showOn: "categories" })] } });
    expect(ids(shopPageSections(d, "storefront", "shop"))).toEqual(["shop", "both", "shop-main"]);
    expect(ids(shopPageSections(d, "collectionPage", "category"))).toEqual(["both", "cats", "shop-main"]);
    expect(showOnOf(own("x", { showOn: "nonsense" }))).toBe("shop");
  });
  it("draws the same before and after the design is brought to today's format", () => {
    const old = { designFormat: 2, storefront: { sections: [own("a"), own("b")] }, collectionPage: { sections: [own("c")] } };
    const now = upgradeDesign(old);
    expect(now.designFormat).toBe(DESIGN_FORMAT);
    for (const [surface, page] of [["storefront", "shop"], ["collectionPage", "category"]] as const) expect(ids(shopPageSections(now, surface, page))).toEqual(ids(shopPageSections(old, surface, page)));
  });
  it("gives a category design of its own what category pages showed, with its own Products part", () => {
    const base = normalizeDesign({ storefront: { sections: [own("a"), own("both", { showOn: "all" })] } });
    const { design, id } = createAlternate(base, "collectionPage", "Photo");
    const list = shopPageSections(design, `collectionPage~${id}`, "category");
    expect(list.map((s: any) => s.type)).toEqual(["RichTextSection", "ShopMainSection"]);
    expect(new Set([...ids(design.storefront.sections), ...ids(list)]).size).toBe(design.storefront.sections.length + list.length);
  });
});

it("the name and price rule writes nothing until the owner chooses", () => {
  expect(cardPriceLayoutCss({})).toBe("");
  expect(cardPriceLayoutCss({ cardPriceLayout: "sideways" })).toBe("");
  expect(cardPriceLayoutCss({ cardPriceLayout: "below" })).toContain("column");
  expect(cardPriceLayoutCss({ cardPriceLayout: "beside" })).toContain("row");
});
