import { describe, expect, it } from "vitest";
import { COPY_SCHEMA } from "../../features/site/storeCopy";
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { pageToTurnTo, styleShowsOn, wordShowsOn } from "./settingPages";

const ALL = ["heroPage", "storefront", "collectionPage", "productPage", "cartPage", "page404", "wishlistPage", "accountPage", "page"];
const turn = (group: string, now = "heroPage") => pageToTurnTo(styleShowsOn(group), now, ALL, group);

describe("the page a setting picked in Find is shown on", () => {
  it("turns to the page that has it, and stays when the page on screen shows it", () => {
    expect(turn("productCard")).toBe("productPage");
    expect(turn("productCard", "productPage")).toBeUndefined();
    expect(turn("productCard", "productPage~gift")).toBeUndefined(); // another layout of the same page
    expect(turn("checkoutLayout")).toBe("cartPage");
    expect(turn("colors")).toBeUndefined();
    expect(turn("header", "cartPage")).toBeUndefined();
    expect(turn("products")).toBeUndefined(); // the home page has product cards too
    expect(turn("products", "cartPage")).toBe("storefront");
    expect(turn("catalogElements", "collectionPage")).toBeUndefined(); // its banner is only on this page
    expect(turn("catalogElements")).toBe("storefront");
    expect(turn("customPages", "page:about")).toBeUndefined();
    expect(turn("bookingsPage")).toBeUndefined(); // this shop has no such page
  });
  it("knows where the shop's words are", () => {
    expect(wordShowsOn("Product page", "buyAddToCart").template).toBe("productPage");
    expect(wordShowsOn("Collection & wishlist pages", "wishlistTitle").template).toBe("wishlistPage");
    expect(wordShowsOn("Custom pages & 404", "notFoundTitle").template).toBe("page404");
    expect(wordShowsOn("Search & filters", "searchPrompt").overlay).toBe("search");
    expect(wordShowsOn("Cart", "cartTitle").overlay).toBe("cart");
  });
  it("covers every group of a page's parts and words, so a new one is not forgotten", () => {
    const everywhere = ["overlayLayout", "searchLayout", "membersOnlyLayout", "passwordPageLayout"];
    expect(REGION_GROUPS.map(g => g.id).filter(id => !styleShowsOn(id).template && !everywhere.includes(id))).toEqual([]);
    const onEvery = ["Header", "Footer", "Sections", "Newsletter", "Site & sharing", "Loading screen", "Maintenance page", "Under construction", "Link page", "Custom pages & 404"];
    const nowhere = COPY_SCHEMA.map(g => g.group).filter(g => { const w = wordShowsOn(g); return !w.template && !w.overlay && !onEvery.includes(g); });
    expect(nowhere).toEqual([]);
  });
});
