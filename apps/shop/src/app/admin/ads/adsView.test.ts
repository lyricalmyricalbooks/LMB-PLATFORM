// What Marketing › Ads works out: the most an ad can cost, which orders are its own, and how an ad says it did.
import { describe, expect, it } from "vitest";
import { SHOP_CURRENCY } from "../moneySign";
import { adName, adOf, adState, adsBoard, backWords, daysTo, endWords, mostOf, newAdId, wordIdeas, type ShopAd } from "./adsView";

const NOW = Date.parse("2026-12-24T17:00:00Z");
const ad = (more: Partial<ShopAd> = {}): ShopAd => ({
  adId: "abcdefgh12", place: "google", name: "Night Moths", products: [{ id: "nm", title: "Night Moths" }], words: "", audience: "looking", country: "CA", daily: 10, total: 140, currency: SHOP_CURRENCY,
  start: "2026-12-14", end: "2026-12-27", status: "on", pausedBy: null, daysLeft: 4, problem: null, stillRunning: false, days: { "2026-12-20": { spent: 9.5 }, "2026-12-21": { spent: 8 }, "2026-10-01": { spent: 100 } },
  spent: 17.5, clicks: 0, shown: 0, figuresAt: null, atHome: "https://ads.example/", createdAt: "2026-12-14T12:00:00Z", ...more,
});
const order = (campaign: string, total: number, more: object = {}): any => ({
  id: `o${Math.random()}`, total, paymentStatus: "paid", createdAt: "2026-12-20T15:00:00Z", acquisition: JSON.stringify({ source: "google", medium: "ad", campaign, landingPage: "/", firstSeenAt: "2026-12-20T14:00:00Z" }), ...more,
});

describe("what an ad may cost", () => {
  it("counts both ends of the run, and what is already spent", () => {
    expect(daysTo("2026-12-24", "2027-01-06")).toBe(14);
    expect(mostOf(10, 14)).toBe(140);
    expect(mostOf(0.1, 3, 17.45)).toBe(17.75);
    expect(mostOf(10, -2, 5)).toBe(5);
  });
});

describe("the orders an ad brought", () => {
  it("knows its own orders by the visit saved with them", () => {
    expect(adOf(order("ad-abcdefgh12", 20))).toBe("abcdefgh12");
    expect(adOf(order("winter-market", 20))).toBe("");
    expect(adOf({} as any)).toBe("");
  });
  it("adds paid orders of the last four weeks, less refunds, and leaves unpaid ones out", () => {
    const board = adsBoard([ad()], [order("ad-abcdefgh12", 30), order("ad-abcdefgh12", 12, { paymentStatus: "unpaid" }), order("ad-someoneelse", 99)], NOW);
    expect(board).toMatchObject({ spent: 17.5, sold: 30, orders: 1, currency: SHOP_CURRENCY });
    expect(board.rows[0]).toMatchObject({ orders: 1, sold: 30 });
    expect(backWords(board)).toContain("for every");
  });
  it("compares nothing when the ad accounts use another currency", () => {
    const board = adsBoard([ad(), ad({ adId: "zzzzzzzz99", currency: "EUR" })], [order("ad-abcdefgh12", 30)], NOW);
    expect(board.currency).toBeNull();
    expect(backWords(board)).toBeNull();
  });
});

describe("how an ad is described", () => {
  it("says plainly when an ended ad lost money, and nothing while it runs", () => {
    const row = (a: ShopAd, sold: number) => ({ ad: a, orders: 0, sold });
    expect(endWords(row(ad({ status: "ended" }), 10))).toMatch(/7\.50 more than it brought in/);
    expect(endWords(row(ad({ status: "ended" }), 40))).toBe("");
    expect(endWords(row(ad(), 0))).toBe("");
  });
  it("warns when an ad may still be spending", () => {
    expect(adState(ad({ status: "paused", stillRunning: true, problem: "still_running" }), "Google").warn).toBe(true);
    expect(adState(ad(), "Google").warn).toBeFalsy();
  });
  it("names an ad after its products", () => {
    expect(adName(["Night Moths"])).toBe("Night Moths");
    expect(adName(["Night Moths", "Mug", "Print"])).toBe("Night Moths and 2 more");
    expect(newAdId()).toMatch(/^[a-z0-9]{8,32}$/);
  });
  it("offers ready-made words that fit the place, and names the one product", () => {
    expect(wordIdeas({ title: "Night Moths", shop: "Moth Press", count: 1 })[0]).toBe("Meet Night Moths, from Moth Press.");
    expect(wordIdeas({ shop: "Moth Press", count: 0 })).toEqual(["Come and have a look at Moth Press.", "Looking for a present? Start at Moth Press."]);
    for (const line of wordIdeas({ title: "A very long title that goes on and on ".repeat(3), shop: "Moth Press", count: 1, max: 100 })) expect(line.length).toBeLessThanOrEqual(100);
  });
});
