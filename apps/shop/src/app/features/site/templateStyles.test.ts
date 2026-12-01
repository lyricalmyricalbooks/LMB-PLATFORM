import { describe, expect, it } from "vitest";
import { ARCH_CSS, MARKET_CSS, INDEX_CSS, ATLAS_CSS, MARQUEE_CSS, MOSAIC_CSS, SHELF_CSS, TEMPLATE_STYLE_IDS, templateStyleId, themeStyleCss } from "./templateStyles";
import { RISO_STOREFRONT_CSS } from "./themeTokens";

describe("full storefront templates", () => {
  it.each([["marquee", MARQUEE_CSS], ["shelf", SHELF_CSS], ["atlas", ATLAS_CSS], ["mosaic", MOSAIC_CSS], ["arch", ARCH_CSS], ["market", MARKET_CSS], ["index", INDEX_CSS]])("%s is scoped to the storefront and token-driven", (_id, css) => {
    expect(css).toContain("[data-fm-store]");
    // No literal colours: every colour comes from a Studio-editable token.
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("picks the stylesheet from the design's print style", () => {
    expect(themeStyleCss({ themeStyle: "marquee" })).toContain(MARQUEE_CSS);
    expect(themeStyleCss({ themeStyle: "shelf" })).toContain(SHELF_CSS);
    expect(themeStyleCss({ themeStyle: "atlas" })).toContain(ATLAS_CSS);
    expect(themeStyleCss({ themeStyle: "mosaic" })).toContain(MOSAIC_CSS);
    expect(themeStyleCss({ themeStyle: "arch" })).toContain(ARCH_CSS);
    expect(themeStyleCss({ themeStyle: "riso" })).toContain(RISO_STOREFRONT_CSS);
    expect(themeStyleCss({ themeStyle: "default" })).toContain(".text-white");
    expect(themeStyleCss({ themeStyle: "default" })).not.toContain("fm-newsletter-btn");
    expect(themeStyleCss({})).toBe("");
    expect(themeStyleCss(null)).toBe("");
  });

  it("names exactly the templates it draws", () => {
    expect([...TEMPLATE_STYLE_IDS]).toEqual(["marquee", "shelf", "atlas", "mosaic", "arch", "market", "index", "folio", "lantern", "gutter", "signal", "kiln", "almanac", "console", "picnic", "cutout", "reel", "aurel", "slowseason", "catalogue", "gallery", "warehouse", "larder", "salon", "workshop", "commission"]);
    expect(templateStyleId({ themeStyle: "shelf" })).toBe("shelf");
    expect(templateStyleId({ themeStyle: "riso" })).toBe("");
  });
});

describe("looks leave the owner's link brightness alone", () => {
  it("every full-strength link rule skips a link the owner dimmed", async () => {
    const { LARDER_CSS } = await import("./templateStyles");
    const { NAV_DIM_VAR } = await import("./headerNav");
    const all = [MARQUEE_CSS, SHELF_CSS, ATLAS_CSS, MOSAIC_CSS, ARCH_CSS, MARKET_CSS, INDEX_CSS, LARDER_CSS].join("\n");
    const rules = all.split("\n").filter((l) => l.includes('[class*="opacity-"]') && l.includes("opacity:1 !important"));
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r).toContain(`:not([style*="${NAV_DIM_VAR}"])`);
  });
});
