// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bookingsData } from "../bookingsApi";
import { extrasData } from "../extrasApi";
import { featuresData } from "../featuresApi";
import { waysData } from "../waysApi";
import type { WayId } from "../../../shared/waysToSell";
import { readSite } from "./helperEdits";
import { siteFacts } from "./siteFacts";
import {
  filterPlace,
  footerPieceState,
  headerPieceState,
  isCopyFieldAvailable,
  isCopyGroupAvailable,
  isProductPieceAvailable,
  isRegionAvailable,
  isSectionAvailable,
  isSectionDesignAvailable,
  isStyleFieldAvailable,
  isStyleGroupAvailable,
  isTemplateAvailable,
  previewDesignWithFeatures,
  previewSettingsWithFeatures,
  resolveStudioFeatures,
  sectionFeatureInfo,
  turnOnShortcuts,
  useStudioFeatures,
  type StudioFeatures,
} from "./studioFeatures";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

describe("studioFeatures", () => {
  describe("resolveStudioFeatures", () => {
    it("resolves on, turnOn, and off states across platform, bookings, ways, and extras", () => {
      const f = resolveStudioFeatures({
        settings: { extras: { repeats: true, trade: false } },
        design: {},
        platform: { off: ["blog", "points"], kept: [], closed: { rentals: true } },
        platformBookings: true,
        waysAllowed: ["events", "classes", "rentals"],
        waysChosen: ["classes"],
        extrasSettings: { extras: { repeats: true, trade: false }, featuresOff: ["reviews"], waysClosed: [] },
        ready: true,
      });

      expect(f.ready).toBe(true);
      expect(f.states.bookings).toBe("on");
      expect(f.states.classes).toBe("on");
      expect(f.states.events).toBe("turnOn");
      expect(f.states.digital).toBe("off");
      expect(f.states.rentals).toBe("off");
      expect(f.isPaused("rentals")).toBe(true);
      expect(f.states.repeats).toBe("on");
      expect(f.states.trade).toBe("turnOn");
      expect(f.states.points).toBe("off");
      expect(f.states.blog).toBe("off");
      expect(f.states.reviews).toBe("off");
      expect(f.states.newsletter).toBe("on");
    });

    it("suppresses turnOn shortcuts in beforeShop mode", () => {
      const f = resolveStudioFeatures({
        settings: {},
        design: {},
        platform: {},
        platformBookings: false,
        waysAllowed: ["events", "classes"],
        waysChosen: [],
        extrasSettings: {},
        beforeShop: true,
      });

      expect(f.ready).toBe(true);
      expect(f.states.events).toBe("off");
      expect(f.states.classes).toBe("off");
      expect(f.states.repeats).toBe("off");
      expect(turnOnShortcuts(f)).toEqual([]);
    });

    it("treats kept and waysClosed features as off and paused", () => {
      const f = resolveStudioFeatures({
        settings: {},
        design: {},
        platform: { off: ["giftcards"], kept: ["giftcards"], closed: { bookings: true } },
        platformBookings: true,
        waysAllowed: ["events"],
        waysChosen: ["events"],
        extrasSettings: { waysClosed: ["events"] },
        ready: true,
      });

      expect(f.states.bookings).toBe("off");
      expect(f.isPaused("bookings")).toBe(true);
      expect(f.states.events).toBe("off");
      expect(f.isPaused("events")).toBe(true);
      expect(f.states.giftcards).toBe("off");
      expect(f.isPaused("giftcards")).toBe(true);
    });
  });

  describe("useStudioFeatures live updates", () => {
    const originals = {
      features: featuresData.watch,
      bookings: bookingsData.watchOn,
      allowed: waysData.watchAllowed,
      chosen: waysData.watchChosen,
      extras: extrasData.watch,
    };
    let host: HTMLDivElement;
    let root: Root;
    let latest: StudioFeatures | null;
    let emitFeatures: (v: any) => void;
    let emitBookings: (v: boolean) => void;
    let emitAllowed: (v: WayId[]) => void;
    let emitChosen: (v: WayId[]) => void;
    let emitExtras: (v: any) => void;

    beforeEach(() => {
      latest = null;
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);
      featuresData.watch = (cb) => { emitFeatures = cb; cb({}); return () => {}; };
      bookingsData.watchOn = (cb) => { emitBookings = cb; cb(false); return () => {}; };
      waysData.watchAllowed = (cb) => { emitAllowed = cb; cb([]); return () => {}; };
      waysData.watchChosen = (cb) => { emitChosen = cb; cb([]); return () => {}; };
      extrasData.watch = (cb) => { emitExtras = cb; cb({}); return () => {}; };
    });

    afterEach(() => {
      act(() => root.unmount());
      host.remove();
      featuresData.watch = originals.features;
      bookingsData.watchOn = originals.bookings;
      waysData.watchAllowed = originals.allowed;
      waysData.watchChosen = originals.chosen;
      extrasData.watch = originals.extras;
    });

    it("reacts immediately when main-app feature sources emit changes", () => {
      function Probe() {
        latest = useStudioFeatures({ settings: {}, design: {} });
        return null;
      }

      act(() => { root.render(h(Probe)); });
      expect(latest?.ready).toBe(true);
      expect(latest?.states.bookings).toBe("off");
      expect(latest?.states.events).toBe("off");

      act(() => {
        emitBookings(true);
        emitAllowed(["events"]);
        emitExtras({ extras: { repeats: true } });
      });
      expect(latest?.states.bookings).toBe("on");
      expect(latest?.states.events).toBe("turnOn");
      expect(latest?.states.repeats).toBe("on");

      act(() => {
        emitChosen(["events"]);
        emitFeatures({ off: ["repeats"], kept: [], closed: { bookings: true } });
      });
      expect(latest?.states.events).toBe("on");
      expect(latest?.states.bookings).toBe("off");
      expect(latest?.states.repeats).toBe("off");
    });
  });

  describe("domain gating rules", () => {
    it("keeps Bookings and Classes distinct including BookTimeSection~photos", () => {
      const classesOnly = resolveStudioFeatures({
        settings: {}, design: {}, platform: {}, platformBookings: false,
        waysAllowed: ["classes"], waysChosen: ["classes"], extrasSettings: {}, ready: true,
      });
      expect(isTemplateAvailable(classesOnly, "classesPage")).toBe(true);
      expect(isTemplateAvailable(classesOnly, "bookingsPage")).toBe(false);
      expect(headerPieceState(classesOnly, "classes").state).toBe("on");
      expect(headerPieceState(classesOnly, "bookings").state).toBe("off");
      expect(isSectionDesignAvailable(classesOnly, { id: "BookTimeSection~photos", type: "BookTimeSection" })).toBe(true);
      expect(isSectionDesignAvailable(classesOnly, { id: "BookTimeSection", type: "BookTimeSection" })).toBe(false);
      expect(isSectionDesignAvailable(classesOnly, { id: "ServiceMenuSection", type: "ServiceMenuSection" })).toBe(false);
      expect(isSectionAvailable(classesOnly, { type: "BookTimeSection", settings: { design: "photos" } })).toBe(true);
      expect(isSectionAvailable(classesOnly, { type: "BookTimeSection", settings: { design: "grid" } })).toBe(false);
      expect(isCopyGroupAvailable(classesOnly, "Classes page")).toBe(true);
      expect(isCopyGroupAvailable(classesOnly, "Bookings page")).toBe(false);
      expect(isStyleGroupAvailable(classesOnly, "bookingsPage")).toBe(false);

      const bookingsOnly = resolveStudioFeatures({
        settings: {}, design: {}, platform: {}, platformBookings: true,
        waysAllowed: [], waysChosen: [], extrasSettings: {}, ready: true,
      });
      expect(isTemplateAvailable(bookingsOnly, "bookingsPage")).toBe(true);
      expect(isTemplateAvailable(bookingsOnly, "classesPage")).toBe(false);
      expect(isSectionDesignAvailable(bookingsOnly, { id: "ServiceMenuSection", type: "ServiceMenuSection" })).toBe(true);
      expect(isSectionDesignAvailable(bookingsOnly, { id: "BookTimeSection~photos", type: "BookTimeSection" })).toBe(true);
      expect(isStyleGroupAvailable(bookingsOnly, "bookingsPage")).toBe(true);
      expect(isCopyGroupAvailable(bookingsOnly, "Bookings page")).toBe(true);
      expect(isCopyGroupAvailable(bookingsOnly, "Classes page")).toBe(false);

      const neither = resolveStudioFeatures({
        settings: {}, design: {}, platform: {}, platformBookings: false,
        waysAllowed: ["classes"], waysChosen: [], extrasSettings: {}, ready: true,
      });
      expect(sectionFeatureInfo(neither, "BookTimeSection", "BookTimeSection~photos")?.state).toBe("turnOn");
      expect(sectionFeatureInfo(neither, "BookTimeSection", "BookTimeSection")?.state).toBe("off");
    });

    it("keeps Style › Accounts available when customerAccounts is false, while hiding account page/offer/copy", () => {
      const f = resolveStudioFeatures({
        settings: {}, design: { customerAccounts: false }, platform: {},
        platformBookings: false, waysAllowed: [], waysChosen: [], extrasSettings: {}, ready: true,
      });
      expect(f.states.accounts).toBe("on");
      expect(f.accountsLive).toBe(false);
      expect(isStyleGroupAvailable(f, "accounts")).toBe(true);
      expect(headerPieceState(f, "account").state).toBe("on");
      expect(isTemplateAvailable(f, "accountPage")).toBe(false);
      expect(isRegionAvailable(f, "checkoutAccountOffer")).toBe(false);
      expect(isStyleGroupAvailable(f, "accountLayout")).toBe(false);
      expect(isCopyGroupAvailable(f, "Customer account")).toBe(false);
      expect(isCopyFieldAvailable(f, "coAccountHeading")).toBe(false);
      expect(filterPlace(f, { id: "accounts", label: "Accounts", words: "", page: "accountPage", go: "style:accounts" })).toEqual({
        id: "accounts", label: "Accounts", words: "", page: undefined, go: "style:accounts",
      });

      const platformOff = resolveStudioFeatures({
        settings: {}, design: { customerAccounts: false }, platform: { off: ["accounts"] },
        platformBookings: false, waysAllowed: [], waysChosen: [], extrasSettings: {}, ready: true,
      });
      expect(isStyleGroupAvailable(platformOff, "accounts")).toBe(false);
      expect(headerPieceState(platformOff, "account").state).toBe("off");
      expect(filterPlace(platformOff, { id: "accounts", label: "Accounts", words: "", page: "accountPage", go: "style:accounts" })).toBeNull();
    });

    it("gates Pick a set on discounts && pickthree (design-ahead without setsLive)", () => {
      const on = resolveStudioFeatures({
        settings: { setsLive: false }, design: {}, platform: {},
        platformBookings: false, waysAllowed: [], waysChosen: [], extrasSettings: {}, ready: true,
      });
      expect(on.setsOn).toBe(true);
      expect(isTemplateAvailable(on, "setsPage")).toBe(true);
      expect(isCopyGroupAvailable(on, "Pick a set page")).toBe(true);

      const noPickThree = resolveStudioFeatures({
        settings: { setsLive: true }, design: {}, platform: { off: ["pickthree"] },
        platformBookings: false, waysAllowed: [], waysChosen: [], extrasSettings: {}, ready: true,
      });
      expect(noPickThree.setsOn).toBe(false);
      expect(isTemplateAvailable(noPickThree, "setsPage")).toBe(false);
      expect(isStyleGroupAvailable(noPickThree, "setsLayout")).toBe(false);
      expect(isCopyFieldAvailable(noPickThree, "setsFooterLink")).toBe(false);
    });

    it("gates footer pieces, bilingual language switch, style/copy fields, regions, product pieces, and places", () => {
      const f = resolveStudioFeatures({
        settings: {},
        design: { bilingual: false },
        platform: { off: ["newsletter", "reviews", "giftcards", "backinstock", "wishlist", "filters", "discounts"] },
        platformBookings: false,
        waysAllowed: [],
        waysChosen: [],
        extrasSettings: { extras: { languages: false } },
        ready: true,
      });

      expect(footerPieceState(f, "signup", {}).state).toBe("off");
      expect(footerPieceState(f, "language", { bilingual: true }).state).toBe("on");
      expect(footerPieceState(f, "language", {}).state).toBe("turnOn");
      expect(headerPieceState(f, "currency").state).toBe("on");
      expect(isRegionAvailable(f, "newsletterPanel")).toBe(false);
      expect(isRegionAvailable(f, "productReviews")).toBe(false);
      expect(isRegionAvailable(f, "checkoutDiscount")).toBe(false);
      expect(isStyleFieldAvailable(f, "regions.productReviewsVisible")).toBe(false);
      expect(isStyleFieldAvailable(f, "showCardWishlist")).toBe(false);
      expect(isStyleFieldAvailable(f, "showCatalogControls")).toBe(false);
      expect(isStyleFieldAvailable(f, "cartDrawerShowDiscountCode")).toBe(false);
      expect(isCopyFieldAvailable(f, "wishlistEmpty")).toBe(false);
      expect(isCopyFieldAvailable(f, "newsletterHeading")).toBe(false);
      expect(isProductPieceAvailable(f, "giftCard")).toBe(false);
      expect(isProductPieceAvailable(f, "backInStock")).toBe(false);
      expect(isProductPieceAvailable(f, "title")).toBe(true);
      expect(filterPlace(f, { id: "news", label: "Signup", words: "", go: "footer:signup" })).toBeNull();
      expect(filterPlace(f, { id: "rev", label: "Reviews", words: "", go: "copy:Reviews" })).toBeNull();
      expect(filterPlace(f, { id: "wish", label: "Wishlist", words: "", page: "wishlistPage", go: "style:general" })).toBeNull();
    });
  });

  describe("non-destructive previews, shortcuts, and Ask the Helper", () => {
    it("strips off-feature sections only from preview copies and preserves draft data", () => {
      const f = resolveStudioFeatures({
        settings: { bookingsLive: false },
        design: {},
        platform: { off: ["newsletter"] },
        platformBookings: false,
        waysAllowed: ["events"],
        waysChosen: [],
        extrasSettings: {},
        ready: true,
      });
      const draft = {
        heroPage: {
          sections: [
            { id: "s1", type: "HeroSection", settings: {} },
            { id: "s2", type: "BookTimeSection", settings: { design: "grid" } },
            { id: "s3", type: "NewsletterSection", settings: {} },
          ],
        },
        overlaySections: [{ id: "o1", type: "NewsletterPopupSection", settings: {} }],
      };

      const preview = previewDesignWithFeatures(draft, f);
      expect(preview.heroPage.sections.map(s => s.id)).toEqual(["s1"]);
      expect(preview.overlaySections).toEqual([]);
      // Original draft stays untouched.
      expect(draft.heroPage.sections.map(s => s.id)).toEqual(["s1", "s2", "s3"]);
      expect(draft.overlaySections.map(s => s.id)).toEqual(["o1"]);

      const previewSettings = previewSettingsWithFeatures({ featuresOff: [], waysClosed: [] }, f);
      expect(previewSettings.featuresOff).toContain("newsletter");
    });

    it("lists only owner-toggleable turnOn features in turnOnShortcuts", () => {
      const f = resolveStudioFeatures({
        settings: {},
        design: {},
        platform: { off: ["trade"] },
        platformBookings: false,
        waysAllowed: ["events", "classes"],
        waysChosen: ["classes"],
        extrasSettings: { extras: { repeats: true } },
        ready: true,
      });
      const ids = turnOnShortcuts(f).map(s => s.id);
      expect(ids).toContain("events");
      expect(ids).not.toContain("classes");
      expect(ids).not.toContain("digital");
      expect(ids).not.toContain("repeats");
      expect(ids).not.toContain("trade");
      expect(ids).toContain("points");
    });

    it("filters Ask the Helper facts and rejects adding sections whose feature is off", () => {
      const featuresOff = resolveStudioFeatures({
        settings: { bookingsLive: false },
        design: {},
        platform: { off: ["newsletter"] },
        platformBookings: false,
        waysAllowed: [],
        waysChosen: [],
        extrasSettings: {},
        ready: true,
      });
      const ctx = {
        design: { heroPage: { sections: [] } },
        surface: "heroPage",
        pageName: "Home page",
        templates: [{ id: "heroPage", label: "Home" }],
        pages: [],
        books: [],
        settings: {},
        words: (t: string) => t,
        features: featuresOff,
      };
      const facts = siteFacts(ctx, "add booking and newsletter");
      expect(facts.text).not.toContain("ServiceMenuSection =");
      expect(facts.text).not.toContain("NewsletterSection =");
      expect(facts.text).not.toContain("header.bookings");
      expect(facts.text).not.toContain("footer.signup");

      const rejected = readSite({
        about: "website",
        edits: [
          { do: "add", part: "", place: "", value: "ServiceMenuSection", items: [], words: [] },
          { do: "add", part: "", place: "", value: "NewsletterSection", items: [], words: [] },
        ],
      }, facts, ctx);
      expect(rejected.edits).toEqual([]);
      expect(rejected.missed).toBe(2);
    });
  });
});
