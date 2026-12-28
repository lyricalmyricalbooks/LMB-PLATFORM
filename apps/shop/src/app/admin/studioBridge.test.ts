import { describe, expect, it } from "vitest";
import { websiteVisibility, type FeatureBridgeId } from "./studioBridge";
import {
  featurePageLink,
  pageTemplateForFeature,
  resolveStudioFeatures,
  sectionAdminLink,
  turnOnShortcuts,
} from "./studio/studioFeatures";
import { parseStudioLocation, studioHash } from "../lib/studioLocation";
import { previewFeatureData } from "../features/site/bookTimePreview";
import { WAY_IDS } from "../../shared/waysToSell";

const ALL_BRIDGE_FEATURES: { id: FeatureBridgeId; templateId: string; liveKey: string; path: string; hideHeaderKey?: string }[] = [
  { id: "bookings", templateId: "bookingsPage", liveKey: "bookingsLive", path: "/book", hideHeaderKey: "hideHeaderBookings" },
  { id: "events", templateId: "eventsPage", liveKey: "eventsLive", path: "/events", hideHeaderKey: "hideHeaderEvents" },
  { id: "classes", templateId: "classesPage", liveKey: "classesLive", path: "/classes", hideHeaderKey: "hideHeaderClasses" },
  { id: "giving", templateId: "supportPage", liveKey: "givingLive", path: "/support", hideHeaderKey: "hideHeaderSupport" },
  { id: "memberships", templateId: "membershipPage", liveKey: "membershipsLive", path: "/membership" },
  { id: "rentals", templateId: "rentalsPage", liveKey: "rentalsLive", path: "/rentals" },
  { id: "sets", templateId: "setsPage", liveKey: "setsLive", path: "/sets" },
];

describe("websiteVisibility", () => {
  it("covers all seven bridge feature pages when hidden until ready", () => {
    for (const f of ALL_BRIDGE_FEATURES) {
      const v = websiteVisibility(f.id, { [f.liveKey]: false, design: {} });
      expect(v.featureId).toBe(f.id);
      expect(v.templateId).toBe(f.templateId);
      expect(v.live).toBe(false);
      expect(v.tone).toBe("info");
      expect(v.actionLabel).toBe("Design ahead");
      expect(v.target).toEqual({ templateId: f.templateId, leftTab: "sections" });
    }
  });

  it("reports header and footer, header-only, footer-only, and unlinked live states", () => {
    const both = websiteVisibility("bookings", {
      bookingsLive: true,
      design: {
        menus: {
          header: [{ label: "Book", value: "/book" }],
          footer: [{ label: "Book a time", value: "/book" }],
        },
      },
    });
    expect(both.tone).toBe("ok");
    expect(both.inHeader).toBe(true);
    expect(both.inFooter).toBe(true);
    expect(both.headline).toBe("Live in your header and footer");

    const headerOnly = websiteVisibility("events", {
      eventsLive: true,
      design: {
        hideFooterLinks: true,
        menus: {
          header: [{ label: "Events", value: "/events" }],
        },
      },
    });
    expect(headerOnly.live).toBe(true);
    expect(headerOnly.inHeader).toBe(true);
    expect(headerOnly.inFooter).toBe(false);
    expect(headerOnly.headline).toBe("Live in your header menu");

    const footerOnly = websiteVisibility("memberships", {
      membershipsLive: true,
      design: {
        menus: {
          header: [],
          footer: [{ label: "Membership", value: "/membership" }],
        },
      },
    });
    expect(footerOnly.inHeader).toBe(false);
    expect(footerOnly.inFooter).toBe(true);
    expect(footerOnly.tone).toBe("ok");
    expect(footerOnly.headline).toBe("Live in your footer");

    const hidden = websiteVisibility("bookings", {
      bookingsLive: true,
      design: {
        hideHeaderBookings: true,
        hideFooterLinks: true,
        menus: { header: [] },
      },
    });
    expect(hidden.inHeader).toBe(false);
    expect(hidden.inFooter).toBe(false);
    expect(hidden.tone).toBe("warn");
    expect(hidden.headline).toBe("Not linked in your menu or footer");
    expect(hidden.actionLabel).toBe("Show it in the designer");

    const hiddenViaGroups = websiteVisibility("bookings", {
      bookingsLive: true,
      design: {
        hideHeaderBookings: true,
        footerGroups: [{ id: "connect" }],
        menus: {
          header: [],
          footer: [{ id: "footer-book", label: "Book", type: "url", value: "/book", footerGroup: "connect", hidden: true }],
        },
      },
    });
    expect(hiddenViaGroups.inHeader).toBe(false);
    expect(hiddenViaGroups.inFooter).toBe(false);
    expect(hiddenViaGroups.tone).toBe("warn");
    expect(hiddenViaGroups.headline).toBe("Not linked in your menu or footer");
  });

  it("detects unpublished draft changes on the feature page only", () => {
    const clean = websiteVisibility("bookings", {
      bookingsLive: true,
      design: { bookingsPage: { sections: [{ id: "a", type: "BookTimeSection" }] } },
      draftDesign: {
        bookingsPage: { sections: [{ type: "BookTimeSection", id: "a" }] },
        eventsPage: { sections: [{ id: "ev" }] },
      },
    });
    expect(clean.hasDraftChanges).toBe(false);
    expect(clean.tone).toBe("ok");

    const dirty = websiteVisibility("bookings", {
      bookingsLive: true,
      design: { bookingsPage: { sections: [{ id: "a" }] } },
      draftDesign: { bookingsPage: { sections: [{ id: "a" }, { id: "b" }] } },
    });
    expect(dirty.hasDraftChanges).toBe(true);
    expect(dirty.tone).toBe("warn");
    expect(dirty.headline).toBe("Unpublished changes waiting");
    expect(dirty.actionLabel).toBe("Review in designer");
  });
});

describe("studioLocation sectionId round-trip", () => {
  it("keeps valid s=<sectionId> params and drops malformed values", () => {
    const hash = studioHash({ templateId: "bookingsPage", leftTab: "sections", sectionId: "sec-book_1" });
    expect(hash).toContain("s=sec-book_1");
    expect(parseStudioLocation(hash)).toEqual({
      templateId: "bookingsPage",
      leftTab: "sections",
      sectionId: "sec-book_1",
    });

    expect(parseStudioLocation("#designer?t=bookingsPage&s=bad%20id!")?.sectionId).toBeUndefined();
    expect(parseStudioLocation(`#designer?t=bookingsPage&s=${"a".repeat(121)}`)?.sectionId).toBeUndefined();
  });
});

describe("studioFeatures bridge helpers & live settings sync", () => {
  it("returns readiness links for active feature pages and maps pageTemplateForFeature", () => {
    const features = resolveStudioFeatures({
      platformBookings: true,
      waysAllowed: [...WAY_IDS],
      waysChosen: ["events"],
      settings: { bookingsLive: true, eventsLive: false },
    });

    expect(pageTemplateForFeature("bookings")).toBe("bookingsPage");
    expect(pageTemplateForFeature("events")).toBe("eventsPage");
    expect(pageTemplateForFeature("giving")).toBe("supportPage");
    expect(pageTemplateForFeature("memberships")).toBe("membershipPage");
    expect(pageTemplateForFeature("rentals")).toBe("rentalsPage");
    expect(pageTemplateForFeature("classes")).toBe("classesPage");
    expect(pageTemplateForFeature("points")).toBeNull();

    expect(featurePageLink(features, "bookingsPage")).toMatchObject({
      featureId: "bookings",
      live: true,
      statusLabel: "Live on your shop",
      adminPlace: "bookings",
    });
    expect(featurePageLink(features, "eventsPage")).toMatchObject({
      featureId: "events",
      live: false,
      statusLabel: "Ready to design",
      adminPlace: "events",
    });
    expect(featurePageLink(features, "classesPage")).toBeNull();
  });

  it("returns contextual section admin links and distinguishes Classes photos from Bookings", () => {
    const classesOnly = resolveStudioFeatures({
      platformBookings: false,
      waysAllowed: ["classes"],
      waysChosen: ["classes"],
    });
    expect(sectionAdminLink(classesOnly, "BookTimeSection", { design: "photos" })).toMatchObject({
      label: "Manage in Classes",
      adminPlace: "classes",
    });
    expect(sectionAdminLink(classesOnly, "BookTimeSection", { design: "list" })).toBeNull();

    const full = resolveStudioFeatures({
      platformBookings: true,
      waysAllowed: [...WAY_IDS],
      waysChosen: [],
    });
    expect(sectionAdminLink(full, "ServiceMenuSection")?.adminPlace).toBe("bookings");
    expect(sectionAdminLink(full, "ProductReviewsSection")?.adminPlace).toBe("reviews");
    expect(sectionAdminLink(full, "NewsletterSection")?.adminPlace).toBe("newsletter");
    expect(sectionAdminLink(full, "CollectionListSection")?.adminPlace).toBe("collections");
    expect(sectionAdminLink(full, "AppBlockSection")?.adminPlace).toBe("settings/apps");
    expect(sectionAdminLink(full, "HeroSection")).toBeNull();
  });

  it("anchors turnOnShortcuts to general#gs-ways and general#gs-extras", () => {
    const features = resolveStudioFeatures({
      waysAllowed: ["events"],
      waysChosen: [],
    });
    const list = turnOnShortcuts(features);
    const events = list.find(i => i.id === "events");
    const languages = list.find(i => i.id === "languages");
    expect(events?.settingsPage).toBe("general#gs-ways");
    expect(events?.settingsAnchor).toBe("gs-ways");
    expect(languages?.settingsPage).toBe("general#gs-extras");
    expect(languages?.settingsAnchor).toBe("gs-extras");
  });

  it("syncs expanded live settings fields into resolved settings", () => {
    const features = resolveStudioFeatures({
      settings: { social: { instagram: "https://old.example" }, policies: { returns: "Old" } },
      extrasSettings: {
        social: { instagram: "https://new.example" },
        contactEmail: "hello@shop.example",
        storeName: "New Shop",
        policies: { returns: "30 days" },
        languages: { fr: true },
        countries: { USD: { on: true } },
        currencies: ["CAD", "USD"],
        payments: { stripe: { connected: true } },
        welcomeOffer: { on: true },
        collections: [{ slug: "staff-picks" }],
        shopFilters: { on: true },
        checkoutQuestions: [{ id: "q1" }],
        appBlocks: [{ id: "a1" }],
        referrals: { on: true },
        linkPage: { title: "Links" },
        accountChoices: { birthday: true },
      },
    });
    expect(features.settings.social).toEqual({ instagram: "https://new.example" });
    expect(features.settings.contactEmail).toBe("hello@shop.example");
    expect(features.settings.storeName).toBe("New Shop");
    expect(features.settings.policies).toEqual({ returns: "30 days" });
    expect(features.settings.languages).toEqual({ fr: true });
    expect(features.settings.countries).toEqual({ USD: { on: true } });
    expect(features.settings.payments).toEqual({ stripe: { connected: true } });
    expect(features.settings.collections).toEqual([{ slug: "staff-picks" }]);
    expect(features.settings.linkPage).toEqual({ title: "Links" });
    expect(features.settings.accountChoices).toEqual({ birthday: true });
  });
});

describe("previewFeatureData", () => {
  it("reads injected object payloads and falls back to null when absent", () => {
    const live = { on: true, events: [{ id: "ev-1", title: "Launch night" }] };
    expect(previewFeatureData("previewEvents", { settings: { previewEvents: live } })).toEqual(live);
    expect(previewFeatureData("previewEvents", { settings: {} })).toBeNull();
    expect(previewFeatureData("previewSets", { settings: { previewSets: [] } })).toEqual([]);
    expect(previewFeatureData("previewRentals", null)).toBeNull();
  });
});
