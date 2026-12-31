import { describe, expect, it } from "vitest";
import { starterForShop } from "./starterDesign";
import { presetSections } from "./presetContent";
import { THEME_LIBRARY } from "./themeLibrary";

/** A starter's website for a shop that only does bookings: nothing in it may sell a thing or lead to the shop. */
const PRODUCT_TALK = /\b(deliver\w*|shipping|in stock|your order|add to bag|sizes?|returns?|collect|shop all)\b/i;
const starters = (THEME_LIBRARY as any[]).filter((t) => t.content?.bookings);

describe("a starter's bookings website", () => {
  it.each(starters.map((t) => [t.id, t]))("%s sells nothing and leads to booking", (_id, theme: any) => {
    const made: any = starterForShop(theme, "services");
    expect(made.content.bookings).toBeUndefined();
    expect(made.global.hideCartButton).toBe(true);
    for (const page of ["heroPage", "page:about"]) {
      // A picture tile's "size" is how big it is drawn, not something a shopper reads.
      const text = JSON.stringify(presetSections(made)[page] || []).replace(/"size":"(big|wide)",?/g, "");
      expect(text, page).not.toMatch(/\/collections\/|\/books\/|\/products\//);
      expect(text, page).not.toMatch(PRODUCT_TALK);
      expect(text, page).not.toContain("ProductShowcaseGridSection");
    }
    expect(presetSections(made).heroPage.some((s: any) => s.type === "BookTimeSection" || s.type === "ServiceMenuSection")).toBe(true);
    expect(made.global.announcementText).not.toMatch(PRODUCT_TALK);
  });

  it("leaves a products shop and a shop that does both on the product pages", () => {
    for (const theme of starters) for (const kind of ["products", "both"]) expect(JSON.stringify(presetSections(starterForShop(theme, kind) as any).heroPage), theme.id).toContain("ProductShowcaseGridSection");
  });

  it.each(starters.map((t) => [t.id, t]))("%s's menus lead to nothing for sale", (_id, theme: any) => {
    const menus: any = (starterForShop(theme, "services") as any).content.sampleMenus?.menus || {};
    for (const link of [...(menus.header || []), ...(menus.footer || [])]) expect(String(link.value), link.label).not.toMatch(/^\/(collections|cart|track)|shipping/);
    // A shop that does both keeps its menus as drawn.
    expect((starterForShop(theme, "both") as any).content.sampleMenus).toEqual(theme.content.sampleMenus);
  });
});
