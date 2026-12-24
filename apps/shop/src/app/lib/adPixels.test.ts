// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./afterPageLoad", () => ({ afterPageLoad: (fn: () => void) => fn() }));
vi.mock("../../lib/authSession", () => ({ restoredUser: vi.fn(async () => null) }));
vi.mock("./ownerDevice", () => ({ isOwnerDevice: vi.fn(() => false), isShopOwner: vi.fn(() => false), looksAutomated: vi.fn(() => false) }));
vi.mock("../features/site/themePreview", () => ({ inThemePreview: () => false }));
import { isOwnerDevice } from "./ownerDevice";
import { __resetAdPixelsForTests, adIdsOf, adItems, adPixelsEvent, adPixelsRoute, adProduct, adsAllowedPath, cleanAdId, configureAdPixels } from "./adPixels";
import "./adVendors";
import { CONSENT_EVENT, CONSENT_KEY } from "./consent";

const flush = () => new Promise(r => setTimeout(r, 5));
const IDS = { analytics: { metaPixelId: "1234567890123456", pinterestTagId: "2612345678901", tiktokPixelId: "c4abcd1234efgh5678ij" } };
const scripts = () => Array.from(document.head.querySelectorAll("script")).map(s => s.getAttribute("src"));
const say = (marketing: boolean) => {
  localStorage.setItem(CONSENT_KEY, JSON.stringify({ necessary: true, analytics: true, marketing }));
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT));
};

describe("ad tracking codes", () => {
  it("accepts only real-looking IDs", () => {
    expect(cleanAdId.meta(" 1234567890123456 ")).toBe("1234567890123456");
    expect(cleanAdId.meta("<script>")).toBe("");
    expect(cleanAdId.pinterest("2612345678901")).toBe("2612345678901");
    expect(cleanAdId.pinterest("abc")).toBe("");
    expect(cleanAdId.tiktok("c4abcd1234efgh5678ij")).toBe("C4ABCD1234EFGH5678IJ");
    expect(cleanAdId.tiktok("C4AB-12")).toBe("");
    expect(cleanAdId.google("aw-123456789/AbC-D_efG")).toBe("AW-123456789/AbC-D_efG");
    expect(cleanAdId.google("G-ABC1234")).toBe("");
    expect(cleanAdId.snapchat("1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d")).toBe("1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d");
    expect(cleanAdId.reddit("t2_abc123")).toBe("t2_abc123");
    expect(cleanAdId.reddit("abc123")).toBe("");
    expect(cleanAdId.microsoft("123456789")).toBe("123456789");
    expect(Object.values(adIdsOf(null)).join("")).toBe("");
  });

  it("never sends page views from the admin or pages with a shopper's own details", () => {
    for (const p of ["/admin", "/admin/orders", "/account", "/account/orders", "/track", "/studio-fixture.html"]) expect(adsAllowedPath(p), p).toBe(false);
    for (const p of ["/", "/books/salt", "/checkout", "/collections/new"]) expect(adsAllowedPath(p), p).toBe(true);
  });

  describe("loading", () => {
    beforeEach(() => {
      __resetAdPixelsForTests();
      document.head.innerHTML = "";
      localStorage.clear();
      sessionStorage.clear();
      for (const k of ["fbq", "_fbq", "pintrk", "ttq", "TiktokAnalyticsObject", "gtag", "dataLayer", "snaptr", "rdt", "uetq", "UET"]) delete (window as any)[k];
      vi.mocked(isOwnerDevice).mockReturnValue(false);
      window.history.replaceState(null, "", "/");
    });

    it("loads nothing before the shopper says yes to marketing, then everything", async () => {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ necessary: true, analytics: true, marketing: false }));
      configureAdPixels(IDS);
      await flush();
      expect(scripts()).toEqual([]);
      expect((window as any).fbq).toBeUndefined();

      say(true);
      await flush();
      expect(scripts()).toEqual([
        "https://connect.facebook.net/en_US/fbevents.js",
        "https://s.pinimg.com/ct/core.js",
        "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=C4ABCD1234EFGH5678IJ&lib=ttq",
      ]);
      expect((window as any).fbq.queue).toEqual([["consent", "grant"], ["set", "autoConfig", false, "1234567890123456"], ["init", "1234567890123456"], ["track", "PageView"]]);
      expect((window as any).pintrk.queue).toEqual([["load", "2612345678901"], ["page"]]);
      expect((window as any).ttq).toContainEqual(["page"]);
    });

    it("stops sending after the shopper changes their mind", async () => {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ marketing: true }));
      configureAdPixels(IDS);
      await flush();
      say(false);
      await flush();
      expect((window as any).fbq.queue).toContainEqual(["consent", "revoke"]);
      const before = (window as any).pintrk.queue.length;
      window.history.replaceState(null, "", "/books/salt");
      await adPixelsRoute();
      await adPixelsEvent("purchase", { items: [], value: 25, currency: "CAD", orderId: "o1" });
      expect((window as any).pintrk.queue.length).toBe(before);
    });

    it("never runs in the owner's own browser", async () => {
      vi.mocked(isOwnerDevice).mockReturnValue(true);
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ marketing: true }));
      configureAdPixels(IDS);
      await flush();
      expect(scripts()).toEqual([]);
    });

    it("sends one page view per page, and none from a shopper's account", async () => {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ marketing: true }));
      configureAdPixels({ analytics: { metaPixelId: "1234567890123456" } });
      await flush();
      await adPixelsRoute();
      const views = () => (window as any).fbq.queue.filter((c: unknown[]) => c[1] === "PageView");
      expect(views()).toHaveLength(1);
      window.history.replaceState(null, "", "/account");
      await adPixelsRoute();
      expect(views()).toHaveLength(1);
    });

    const ALL = { analytics: { ...IDS.analytics, googleAdsTag: "AW-123456789/AbC-D_efG", snapchatPixelId: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d", redditPixelId: "t2_abc123", microsoftAdsTag: "123456789" } };
    const order = { items: adItems([{ id: "mug", variantId: "blue", price: 20, quantity: 2, title: "Mug" }, { id: "card", giftCardDetails: { email: "friend@example.com" }, price: 50, quantity: 1 }]), value: 95.5, currency: "CAD", orderId: "o9" };
    const calls = () => {
      const w = window as any;
      return { meta: w.fbq.queue, pinterest: w.pintrk.queue, tiktok: w.ttq, google: w.dataLayer.map((a: IArguments) => [...a]), snapchat: w.snaptr.queue, reddit: w.rdt.callQueue, microsoft: w.uetq } as Record<string, any[]>;
    };

    it("tells every company what was bought, with the ids in the shop's product files", async () => {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ marketing: true }));
      configureAdPixels(ALL);
      await adPixelsEvent("purchase", order);
      const c = calls();
      expect(c.meta).toContainEqual(["track", "Purchase", { value: 95.5, currency: "CAD", content_type: "product", content_ids: ["mug_blue"], contents: [{ id: "mug_blue", quantity: 2 }] }, { eventID: "o9" }]);
      expect(c.pinterest).toContainEqual(["track", "checkout", expect.objectContaining({ value: 95.5, order_id: "o9", line_items: [{ product_id: "mug_blue", product_price: 20, product_quantity: 2 }] })]);
      expect(c.tiktok).toContainEqual(["track", "Purchase", expect.objectContaining({ value: 95.5, contents: [expect.objectContaining({ content_id: "mug_blue" })] }), { event_id: "o9" }]);
      expect(c.google).toContainEqual(["event", "purchase", expect.objectContaining({ send_to: "AW-123456789", items: [{ id: "mug_blue", price: 20, quantity: 2, google_business_vertical: "retail" }] })]);
      expect(c.google).toContainEqual(["event", "conversion", expect.objectContaining({ send_to: "AW-123456789/AbC-D_efG", value: 95.5, currency: "CAD", transaction_id: "o9" })]);
      expect(c.snapchat).toContainEqual(["track", "PURCHASE", expect.objectContaining({ price: 95.5, item_ids: ["mug_blue"], transaction_id: "o9" })]);
      expect(c.reddit).toContainEqual(["track", "Purchase", expect.objectContaining({ value: 95.5, conversionId: "o9", products: [{ id: "mug_blue", quantity: 2, itemPrice: 20 }] })]);
      expect(c.microsoft).toContainEqual(expect.objectContaining({ ecomm_prodid: ["mug_blue"], ecomm_pagetype: "purchase", revenue_value: 95.5 }));
      expect(JSON.stringify(c)).not.toContain("friend@example.com");
    });

    it("sends a product seen, added and checkout started, and each checkout once", async () => {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ marketing: true }));
      window.history.replaceState(null, "", "/books/mug");
      const book = { id: "mug", variants: [{ id: "red", notMade: true }, { id: "blue" }, { id: "green" }] };
      // The page opens before the shop's settings arrive.
      await adPixelsEvent("view", { items: adProduct(book, 20), value: 20, currency: "CAD" });
      configureAdPixels(ALL);
      await flush();
      await adPixelsEvent("add", { items: order.items, value: 40, currency: "CAD" });
      window.history.replaceState(null, "", "/checkout");
      for (let i = 0; i < 2; i++) await adPixelsEvent("checkout", { items: order.items, value: 40, currency: "CAD" });
      const names = (c: any[]) => c.filter((x) => x[0] === "track" || x[0] === "event").map((x) => x[1]);
      const c = calls();
      expect(names(c.meta)).toEqual(["PageView", "ViewContent", "AddToCart", "PageView", "InitiateCheckout"]);
      expect(c.meta).toContainEqual(["track", "ViewContent", { value: 20, currency: "CAD", content_type: "product_group", content_ids: ["mug"] }]);
      expect(names(c.google)).toEqual(["page_view", "view_item", "add_to_cart", "page_view", "begin_checkout"]);
      expect(c.google).toContainEqual(["event", "view_item", expect.objectContaining({ items: [expect.objectContaining({ id: "mug_blue" })] })]);
      expect(names(c.snapchat)).toEqual(["PAGE_VIEW", "VIEW_CONTENT", "ADD_CART", "PAGE_VIEW", "START_CHECKOUT"]);
      expect(names(c.reddit)).toEqual(["PageVisit", "ViewContent", "AddToCart", "PageVisit"]);
    });

    it("counts the product on screen when the shopper says yes on its page, and nothing from before", async () => {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ marketing: false }));
      configureAdPixels(ALL);
      window.history.replaceState(null, "", "/books/mug");
      await adPixelsEvent("view", { items: adProduct({ id: "mug" }, 20), value: 20, currency: "CAD" });
      await adPixelsEvent("add", { items: order.items, value: 40, currency: "CAD" });
      expect((window as any).fbq).toBeUndefined();
      say(true);
      await flush();
      expect(calls().meta.filter((x) => x[0] === "track").map((x) => x[1])).toEqual(["PageView", "ViewContent"]);
    });
  });
});
