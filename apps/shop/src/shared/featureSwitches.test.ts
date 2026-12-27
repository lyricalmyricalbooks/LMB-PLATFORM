// The control room's feature switches as a shop reads them: off reads as never set up, the owner's own answers are left as
// they were, and an ordinary shop is untouched.
import { describe, expect, it } from "vitest";
import { adminFeatures, closedToNew, featureOn, pagesOff, soldHere, withFeaturesOff } from "./featureSwitches";
import { ADMIN_TABS, SUB_TABS } from "../app/admin/adminRoute";
import { NAV } from "../app/admin/riso/nav";
import { STOCKROOM_PAGES, COMBINED_PAGES } from "../app/admin/combined";
import { FEATURE_SWITCHES } from "./featureSwitches";
import { extraChoice } from "./extraFeatures";
import { countryPriceFor } from "./countryPrices";
import { otherLanguages } from "./shopLanguages";
import { REGION_GROUPS } from "../app/features/site/storefrontRegions";

describe("the switches", () => {
  it("leave an ordinary shop's settings exactly as they are", () => {
    const settings = { design: { a: 1 } };
    expect(withFeaturesOff(settings)).toBe(settings);
    expect(featureOn(settings, "reviews")).toBe(true);
    expect(withFeaturesOff(null)).toBeNull();
  });
  it("read an off feature as one the owner never set up, and keep the owner's own answers", () => {
    const settings: any = {
      featuresOff: ["newsletter", "wishlist", "repeats", "made-up"], welcomeOffer: { on: true }, extras: { repeats: true, trade: true },
      design: { hideNewsletter: false, storefront: { hideNewsletter: false }, sections: [{ type: "NewsletterSection" }, { type: "HeroSection" }], home: { hideNewsletter: false, sections: [{ type: "NewsletterPopupSection" }], regions: { newsletterPanelVisible: true } } },
    };
    const before = structuredClone(settings);
    const seen: any = withFeaturesOff(settings);
    expect(settings).toEqual(before);
    expect(seen.welcomeOffer).toBeNull();
    expect(seen.design).toMatchObject({ hideNewsletter: true, storefront: { hideNewsletter: true, showPdpWishlist: false }, home: { hideNewsletter: true, sections: [], regions: { newsletterPanelVisible: false } }, regions: { newsletterPanelMobileVisible: false } });
    expect(seen.design.sections).toEqual([{ type: "HeroSection" }]);
    expect([extraChoice(settings, "repeats"), extraChoice(settings, "trade")]).toEqual([false, true]);
  });
  it("put out the links of a way the control room closed", () => {
    expect(withFeaturesOff({ waysClosed: ["events"], eventsLive: true, eventPages: [1], rentalsLive: true })).toMatchObject({ eventsLive: false, eventPages: [], rentalsLive: true });
    expect([closedToNew({ closed: { events: true } }, "events"), closedToNew(null, "events")]).toEqual([true, false]);
  });
  it("stop selling gift cards and nothing else", () => {
    const off = { featuresOff: ["giftcards"] };
    expect([soldHere(off, { productType: "giftCard" }), soldHere(off, { productType: "book" }), soldHere({}, { productType: "giftCard" })]).toEqual([false, true, true]);
  });
  it("take pages out of the menu, except one kept for what was already sold", () => {
    expect(pagesOff(adminFeatures({ off: ["giftcards", "reviews"], kept: ["giftcards"] }))).toEqual(["reviews"]);
    expect(adminFeatures(undefined)).toEqual({ off: [], kept: [], on: [], closed: [] });
    expect(adminFeatures({ on: ["trywebsites", "made-up"] }).on).toEqual(["trywebsites"]);
  });
  it("charge home prices and show one language, wherever the settings are read from, and leave English and French alone", () => {
    const shop: any = { extras: { countries: true, languages: true, reports: true }, countryPrices: { USD: { on: true, percent: 10 } }, languages: { es: true }, design: { bilingual: true } };
    expect([!!countryPriceFor(shop, "USD", "CAD"), otherLanguages(shop)]).toEqual([true, ["fr", "es"]]);
    const off = { ...shop, featuresOff: ["countries", "languages", "reports"] };
    // As saved (the server) and as the website reads it.
    for (const seen of [off, withFeaturesOff(off)]) {
      expect([countryPriceFor(seen, "USD", "CAD"), otherLanguages(seen), extraChoice(seen, "reports")]).toEqual([null, ["fr"], false]);
    }
  });
  it("name real admin pages and real parts of the shop", () => {
    const settingsPages = NAV.find((n) => n.children)!.children!.map((c) => `settings/${c.id}`);
    const known = new Set<string>([...ADMIN_TABS, ...COMBINED_PAGES.map((p) => p.id), ...STOCKROOM_PAGES.map((p) => `stockroom/${p.id}`), ...settingsPages]);
    const parts = new Set<string>(REGION_GROUPS.flatMap((g) => g.regions.map((r) => r.id)));
    for (const [id, one] of Object.entries(FEATURE_SWITCHES) as [string, { pages?: readonly string[]; parts?: readonly string[]; tabs?: readonly string[] }][]) {
      for (const tab of one.tabs || []) expect(Object.values(SUB_TABS).flat(2), `${id}: ${tab}`).toContain(tab);
      for (const page of one.pages || []) expect(known.has(page), `${id}: ${page}`).toBe(true);
      for (const part of one.parts || []) expect(parts.has(part), `${id}: ${part}`).toBe(true);
    }
  });
});
