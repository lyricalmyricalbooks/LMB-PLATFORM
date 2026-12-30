import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOOTER_DESIGN_OPTIONS, FOOTER_DESIGNS, footerDesign, footerDesignCss, giantNameSize } from "./footerStyle";
import { HEADER_LAYOUT_OPTIONS, HEADER_LAYOUTS, headerLayout, MARKET_HEADER_CSS, RAIL_HEADER_CSS } from "./headerLayout";
import { SEARCH_BOX_CSS } from "./headerPieces";
import { PDP_LAYOUT_OPTIONS, PDP_LAYOUTS, drawnLayout, productPageLayout, productPageLayoutCss } from "./productPageStyle";
import { CARD_DESIGN_OPTIONS, CARD_DESIGNS, cardDesign, cardDesignCss, SHOP_PAGE_LAYOUT_OPTIONS, SHOP_PAGE_LAYOUTS, shopPageLayout, shopPageLayoutCss } from "./cardTypography";

describe("frame designs: header and footer", () => {
  it("leaves every existing shop as it was", () => {
    expect(footerDesign({})).toBe("");
    expect(footerDesignCss({})).toBe("");
    expect(footerDesign({ footerDesign: "made-up" })).toBe("");
    expect(headerLayout({ catalogLayoutStyle: "modern" })).toBe("modern");
  });
  it("offers every footer design and the side menu in Studio", () => {
    expect(FOOTER_DESIGN_OPTIONS.map(o => o.value)).toEqual([...FOOTER_DESIGNS]);
    expect(HEADER_LAYOUT_OPTIONS.map(o => o.value)).toContain("rail");
    expect(HEADER_LAYOUTS).toContain("rail");
    expect(headerLayout({ headerLayout: "rail" })).toBe("rail");
  });
  it("gives every footer design its own rules", () => {
    const css = FOOTER_DESIGNS.filter(Boolean).map(d => footerDesignCss({ footerDesign: d }));
    css.forEach(c => expect(c.length).toBeGreaterThan(40));
    expect(new Set(css).size).toBe(css.length);
  });
  it("sizes the big name to fit, short or long", () => {
    expect(giantNameSize("Ink")).toContain("37.50vw");
    expect(giantNameSize("A very long shop name indeed")).toContain("5.36vw");
  });
  it("offers the search bar header, with the box only on computers in place of the search icon", () => {
    expect(HEADER_LAYOUT_OPTIONS.map(o => o.value)).toContain("market");
    expect(headerLayout({ headerLayout: "market" })).toBe("market");
    expect(MARKET_HEADER_CSS.startsWith(`header[data-hdr-layout="market"] .fm-hdr-searchbox{display:none;}`)).toBe(true);
    expect(MARKET_HEADER_CSS).toContain("@media (min-width:768px)");
    expect(SEARCH_BOX_CSS).toContain(".fm-hdr-search-icon{display:none;}");
    expect(MARKET_HEADER_CSS).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(\d/i);
  });
  it("keeps the side menu to computers", () => {
    expect(RAIL_HEADER_CSS.startsWith("@media (min-width:1024px)")).toBe(true);
  });
});

describe("frame designs: product page, cards, shop page and bag", () => {
  it("leaves every existing shop as it was", () => {
    expect(productPageLayout({})).toBe("");
    expect(productPageLayoutCss({})).toBe("");
    expect(cardDesign({})).toBe("");
    expect(cardDesignCss({})).toBe("");
    expect(shopPageLayout({})).toBe("");
    expect(shopPageLayoutCss({})).toBe("");
    expect(productPageLayout({ pdpLayout: "made-up" })).toBe("");
  });
  it("offers every design in Studio", () => {
    expect(PDP_LAYOUT_OPTIONS.map(o => o.value)).toEqual([...PDP_LAYOUTS]);
    expect(CARD_DESIGN_OPTIONS.map(o => o.value)).toEqual([...CARD_DESIGNS]);
    expect(SHOP_PAGE_LAYOUT_OPTIONS.map(o => o.value)).toEqual([...SHOP_PAGE_LAYOUTS]);
  });
  it("a full-width product page steps aside when the details go under one big photo", () => {
    for (const pdpLayout of ["band", "counter", "scene", "halves"]) {
      expect(drawnLayout({ pdpLayout })).toBe(pdpLayout);
      expect(drawnLayout({ pdpLayout, productContentPosition: "below" })).toBe("");
    }
    expect(drawnLayout({ pdpLayout: "gallery", productContentPosition: "below" })).toBe("gallery");
  });
  it("gives every design its own rules", () => {
    const sets: [readonly string[], (v: string) => string][] = [
      [PDP_LAYOUTS, v => productPageLayoutCss({ pdpLayout: v })],
      [CARD_DESIGNS, v => cardDesignCss({ cardDesign: v })],
      [SHOP_PAGE_LAYOUTS, v => shopPageLayoutCss({ shopPageLayout: v })],
    ];
    // The four of 29 December 2026 are written out in page-looks.css, in the shop page's own words and the product page's.
    const sheet = readFileSync("src/styles/page-looks.css", "utf8");
    const inSheet = (v: string) => (sheet.match(new RegExp(`[^}]*data-(?:pdp-layout|shop-look)="${v}"[^{]*\\{[^}]*\\}`, "g")) || []).join("");
    for (const [values, css] of sets) {
      const out = values.filter(Boolean).map(v => css(v) || inSheet(v));
      out.forEach(c => expect(c.length).toBeGreaterThan(40));
      expect(new Set(out).size).toBe(out.length);
    }
  });
  it("numbers cards from 01 in each grid", () => {
    expect(cardDesignCss({ cardDesign: "numbered" })).toContain("counter-reset");
  });
});
