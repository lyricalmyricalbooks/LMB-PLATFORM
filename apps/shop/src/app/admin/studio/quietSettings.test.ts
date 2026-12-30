// A setting another choice has taken over says so, and its way back really brings it back (quietSettings.ts).
import { describe, expect, it } from "vitest";
import { STYLE_GROUPS, needFor } from "./styleSchema";
import { QUIET_ONCE_CSS, quietSetting, QUIET_WAYS } from "./quietSettings";

const FIELDS = STYLE_GROUPS.flatMap(g => g.fields);
const DENIM = { pageGrid: true, contentWidthMode: "margins", productDetailsLayout: "sections", productImageLayout: "stack", pdpTitleSize: 44, pdpShowTag: false,
  mobileNavStyle: "icon", cartDrawerSide: "page", headerLayout: "split", transparentHeader: true, footerHeadingColor: "#d3dae6", page404: { pagePhotoPlace: "behind", pagePhotoUrl: "/lost.webp" } };

describe("settings another choice decides", () => {
  it("says so for every setting the Denim layout decides itself", () => {
    for (const key of ["fullWidth", "contentWidthMode", "contentSideMargin", "containerWidth", "catalogGridGap", "pdpShowDetailIcons", "showPdpPolicyTab", "pdpTabOrder1", "pdpTabOrder5",
      "pdpDetailsPlacement", "productTitleSize", "pdpShowCaption", "pdpTagStyle", "mobileNavTabSize", "cartDrawerWidth", "cartDrawerBackdropColor", "notFoundDesign", "navPlacement", "footerGroupHeadingsAccent", "logoColor"])
      expect(quietSetting(key, DENIM)?.say, key).toBeTruthy();
  });

  it("stays silent on a website that decides nothing itself", () => {
    const loud = FIELDS.filter(f => !["logoHeight", "phoneNameSide", "hideNewsletter", "risoGrain", "navLineMode", "navLinkActiveColor", "showRecentlyViewed", "shopWallLarge", "shopWallWords", "shopWallWordsAfter", "footerNameLast", "shopFilterBarPick", "shopFilterBarPickName", "headerNameWidth", "headerNameHomeOnly", "headerCategoryColours", "headerBarLook", "showHeaderHours", "footerPictureSide", "footerPaperColor", "footerMovingSpeed"].includes(f.key) && quietSetting(f.key, { catalogLayoutStyle: "modern" })).map(f => f.key);
    expect(loud).toEqual([]);
    expect(quietSetting("logoHeight", { logoUrl: "/logo.png" })).toBeNull();
  });

  it("says which footer a setting is for, and what the six shaped footers decide themselves", () => {
    for (const [key, own] of [["footerPictureSide", "picture"], ["footerPaperColor", "ticket"], ["footerMovingSpeed", "moving"]]) {
      expect(quietSetting(key, { footerDesign: "" })?.way?.value, key).toBe(own);
      expect(quietSetting(key, { footerDesign: own }), key).toBeNull();
    }
    for (const key of ["footerColumns", "footerBrandAlign", "footerLinksAlign", "showFooterDividers", "footerSocialPlace"]) expect(quietSetting(key, { footerDesign: "boxes" })?.id, key).toBe("footer-shape");
    for (const key of ["footerTextSize", "footerPaddingY", "footerBg", "footerGiantSize"]) expect(quietSetting(key, { footerDesign: "boxes" }), key).toBeNull();
    expect(quietSetting("hideNewsletter", { footerDesign: "tiles" })).toBeNull();
  });

  it("says which header a setting is for, and what the six shaped headers decide themselves", () => {
    for (const [key, own] of [["headerNameWidth", "giant"], ["headerNameHomeOnly", "giant"], ["headerCategoryColours", "tabs"], ["headerBarLook", "dock"], ["showHeaderHours", "notice"]]) {
      expect(quietSetting(key, { headerLayout: "split" })?.say, key).toBeTruthy();
      expect(quietSetting(key, { headerLayout: own }), key).toBeNull();
    }
    for (const key of ["logoPosition", "phoneNameSide", "navPlacement", "navCentred", "mobileNavStyle", "mobileNavTabSize", "showSecondaryNavigation", "headerFloating", "transparentHeader"])
      expect(quietSetting(key, { headerLayout: "boxes" })?.say, key).toBeTruthy();
    expect(quietSetting("transparentHeader", { headerLayout: "dock" })).toBeNull();
  });

  it("each way back brings the setting back", () => {
    for (const f of FIELDS) {
      let design: any = { ...DENIM }, quiet = quietSetting(f.key, design);
      for (let i = 0; quiet?.way && i < 3; i++) { design = { ...design, [quiet.way.key]: quiet.way.value }; const next = quietSetting(f.key, design); expect(next?.id, f.key).not.toBe(quiet.id); quiet = next; }
      if (quietSetting(f.key, DENIM)?.way) expect(quiet, f.key).toBeNull();
    }
  });

  it("says when a small shop's products share the width, until that is off or the shop grows", () => {
    expect(quietSetting("productColumnsDesktop", { productsShown: 2, productColumnsDesktop: 4 })?.id).toBe("few-products");
    for (const more of [{ productsShown: 5 }, { productsShown: 0 }, { fitFewProducts: false }, { productColumnsDesktop: 2 }]) expect(quietSetting("productColumnsDesktop", { productsShown: 2, productColumnsDesktop: 4, ...more })).toBeNull();
  });

  it("says why the gap between cards does nothing on a list or a ruled grid, and when a full shop has no need of bigger cards", () => {
    expect(quietSetting("catalogGridGap", { shopPageLayout: "list" })?.id).toBe("shop-list");
    expect(quietSetting("catalogGridGap", { shopPageLayout: "ruled" })?.id).toBe("shop-ruled");
    expect(quietSetting("catalogGridGap", { shopPageLayout: "staggered" })).toBeNull();
    expect(quietSetting("fitFewProducts", { productsShown: 14 })?.id).toBe("enough-products");
    expect(quietSetting("fitFewProducts", { productsShown: 2 })).toBeNull();
  });

  it("only writes real settings, with a value they offer", () => {
    for (const way of QUIET_WAYS) {
      const field: any = FIELDS.find(f => f.key === way.key);
      expect(field, way.key).toBeTruthy();
      if (field.kind === "select") expect(field.options.map((o: any) => o.value), way.key).toContain(way.value);
    }
  });

  it("says when a header placed by hand, a page of parts or a shop without smaller categories decides", () => {
    expect(quietSetting("navPlacement", { headerLayout: "own" })?.id).toBe("header-own");
    expect(quietSetting("pageTitleSize", { onPageOfParts: true })?.id).toBe("page-of-parts");
    expect(quietSetting("pageTitleSize", {})).toBeNull();
    expect(quietSetting("pageGrid", { onPageOfParts: true })).toBeNull();
    expect(quietSetting("navFlatSubcategories", { categories: [{ id: "a", name: "Coats" }] })?.id).toBe("no-inner-lists");
    expect(quietSetting("navFlatSubcategories", { categories: [{ id: "a" }, { id: "b", parentId: "a" }] })).toBeNull();
  });

  it("says when the header's layout places the logo, or the categories sit inside the Shop menu", () => {
    for (const headerLayout of ["rail", "market", "split", "centered"]) expect(quietSetting("logoPosition", { headerLayout })?.id, headerLayout).toBe("logo-placed");
    expect(quietSetting("logoPosition", { headerLayout: "classic" })).toBeNull();
    expect(quietSetting("phoneNameSide", { headerLayout: "market", logoPosition: "center" })?.id).toBe("logo-placed");
    expect(quietSetting("phoneNameSide", { headerLayout: "centered", logoPosition: "left" })).toBeNull();
    expect(quietSetting("phoneNameSide", { logoPosition: "center" })).toBeNull();
    expect(quietSetting("phoneNameSide", { logoPosition: "left" })?.id).toBe("name-side");
    expect(quietSetting("footerBrandVAlign", { footerBrandAlign: "start" })?.id).toBe("footer-logo-side");
    expect(quietSetting("navFlatSubcategories", { navShopLink: "menu", categories: [{ id: "a" }, { id: "b", parentId: "a" }] })?.id).toBe("inside-shop-menu");
    expect(quietSetting("navDropdownHideAll", { navShopLink: "menu", categories: [{ id: "a" }] })).toBeNull();
  });

  it("says what the Classic header, a full-screen bag and a split header decide, once in a list", () => {
    expect(quietSetting("wordmarkSize", { headerLayout: "classic", catalogLayoutStyle: "modern" })?.id).toBe("classic-name");
    expect(quietSetting("navShopLink", { catalogLayoutStyle: "reference" })?.id).toBe("classic-header");
    expect(quietSetting("wordmarkSize", { headerLayout: "modern" })).toBeNull();
    expect(quietSetting("cartDrawerWidth", { cartDrawerSide: "full" })?.id).toBe("bag-full");
    expect(quietSetting("navCentred", { headerLayout: "split", logoPosition: "left" })?.id).toBe("links-placed");
    expect(QUIET_ONCE_CSS).toContain('[data-quiet="classic-name"] ~ .studio-field[data-quiet="classic-name"]');
  });

  it("the footer line's thickness waits for the line", () => expect(needFor("footerAccentLineWidth")?.key).toBe("showFooterAccentLine"));
});
