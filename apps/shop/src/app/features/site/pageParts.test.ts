import { describe, expect, it } from "vitest";
import { clearOldHides, designWithProductParts, productPageSections, PRODUCT_PARTS, withProductParts } from "./pageParts";
import { createAlternate } from "./templateAlternates";
import { regionVisible } from "./storefrontRegions";
import { normalizeDesign } from "../../admin/studio/studioModel";

const own = (id: string) => ({ id, type: "RichTextSection", visible: true, settings: {} });
const types = (list: any[]) => list.map(s => s.type.replace(/^Product|Section$/g, ""));
const ids = (list: any[]) => list.map(s => s.id);

describe("the product page's built-in parts", () => {
  it("come first, in the order the page always had, with the owner's sections after them", () => {
    const d = designWithProductParts({ productPage: { sections: [own("a"), own("b")] } });
    expect(ids(d.productPage.sections)).toEqual(["pdp-main", "pdp-related", "pdp-reviews", "pdp-recent", "a", "b"]);
    expect(d.productPage.sections.every((s: any) => s.visible)).toBe(true);
  });
  it("are left where the owner put them, and nothing changes the second time", () => {
    const d = designWithProductParts({ productPage: { sections: [own("a")] } });
    const list = d.productPage.sections;
    const moved = { ...d, productPage: { sections: [list[4], list[0], list[2], list[1], list[3]] } };
    expect(designWithProductParts(moved)).toBe(moved);
  });
  it("start hidden where the older switches hid them, on this page's own setting too", () => {
    expect(types(productPageSections({ showRelatedProducts: false, showRecentlyViewed: false }, "productPage").filter(s => !s.visible))).toEqual(["Related", "Recent"]);
    expect(types(productPageSections({ showRelatedProducts: true, productPage: { showRelatedProducts: false } }, "productPage").filter(s => !s.visible))).toEqual(["Related"]);
    expect(types(productPageSections({ regions: { productReviewsVisible: false } }, "productPage").filter(s => !s.visible))).toEqual(["Reviews"]);
  });
  it("put back a lost part beside its neighbour, keep one of each, and never hide the buying part", () => {
    const [main, related, reviews, recent] = PRODUCT_PARTS.map(p => ({ id: p.id, type: p.type, visible: true, settings: {} }));
    expect(ids(withProductParts([own("a"), main, own("b"), related, recent], {}))).toEqual(["a", "pdp-main", "b", "pdp-related", "pdp-reviews", "pdp-recent"]);
    expect(ids(withProductParts([own("a"), related, reviews, recent], {}))[0]).toBe("pdp-main");
    expect(ids(withProductParts([main, { ...main, id: "copy" }, related, reviews, recent], {}))).toEqual(["pdp-main", "pdp-related", "pdp-reviews", "pdp-recent"]);
    expect(withProductParts([{ ...main, visible: false }, related, reviews, recent], {})[0].visible).toBe(true);
  });
  it("give an alternate template its own parts with their own ids; one without a list follows the default's", () => {
    const base = normalizeDesign({ productPage: { sections: [own("a")] } });
    const { design, id } = createAlternate(base, "productPage", "Poetry");
    const all = [...design.productPage.sections, ...design[`productPage~${id}`].sections];
    expect(new Set(ids(all)).size).toBe(all.length);
    expect(designWithProductParts(design)).toBe(design);
    const older = designWithProductParts({ alternateTemplates: { productPage: [{ id: "x", name: "X" }, { id: "y", name: "Y" }] }, "productPage~x": { sections: [own("z")] }, "productPage~y": { pdpLayout: "hero" } });
    expect(ids(older["productPage~x"].sections)).toEqual(["pdp-main-x", "pdp-related-x", "pdp-reviews-x", "pdp-recent-x", "z"]);
    expect(older["productPage~y"].sections).toBeUndefined();
    expect(ids(productPageSections(older, "productPage~y"))[0]).toBe("pdp-main");
  });
  it("showing a part again takes an older hide off its box; the recently viewed row only on this page", () => {
    const before = normalizeDesign({ regions: { relatedBooksVisible: false, relatedBooksPadding: 10, recentRowVisible: false } });
    const show = (type: string) => clearOldHides(before, { ...before, productPage: { ...before.productPage, sections: before.productPage.sections.map((s: any) => s.type === type ? { ...s, visible: true } : s) } });
    const related = show("ProductRelatedSection");
    expect(related.regions).toEqual({ relatedBooksPadding: 10, recentRowVisible: false });
    const recent = show("ProductRecentSection");
    expect(recent.regions).toEqual(before.regions);
    expect(regionVisible({ ...recent, regions: { ...recent.regions, ...recent.productPage.regions } }, "recentRow")).toBe(true);
  });
});
