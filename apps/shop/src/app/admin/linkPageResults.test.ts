import { describe, expect, it, vi } from "vitest";
vi.mock("../../lib/firebase", () => ({ auth: {} }));
import { shopDayKey } from "./overview/overviewInsights";
import { acquisitionRows } from "./orderAcquisition";
import { linkOrder, linkResults, type LinkCounts } from "./linkPageResults";

const NOW = Date.parse("2026-12-25T18:00:00Z"), today = shopDayKey(NOW);
const from = (more: object) => JSON.stringify({ source: "instagram", medium: "social", landingPage: "/links", content: "top-1", firstSeenAt: "2026-12-24T12:00:00.000Z", ...more });
const order = (more: object = {}, visit: object = {}) => ({ id: "a", paymentStatus: "paid", total: 50, createdAt: "2026-12-24T18:00:00.000Z", acquisition: from(visit), ...more }) as any;
const counts: LinkCounts = {
  days: [{ day: today, visits: 10, taps: 6, cards: { "top-1": 2, "services-1": 4 }, places: { instagram: 7, direct: 3 } }, { day: "2026-10-01", visits: 99, taps: 99, cards: {}, places: {} }],
  sales: { count: 1, soldMinor: 6500, cards: { "services-1": { count: 1, soldMinor: 6500 } }, places: { instagram: { count: 1, soldMinor: 6500 } } },
};

describe("what the link page did", () => {
  it("adds product orders to the bookings and tickets", () => {
    const r = linkResults(counts, [order(), order({ refundedAmount: 0 }, { content: "", source: "tiktok" }), order({ paymentStatus: "unpaid" }), order({ isTest: true }), order({}, { landingPage: "/" }), order({ createdAt: "2026-10-01T12:00:00.000Z" })], NOW);
    expect(r).toMatchObject({ visits: 10, taps: 6, orders: 2, booked: 1, sales: 3, sold: 165 });
    expect(r.cards).toEqual([{ id: "services-1", count: 4, sales: 1, sold: 65 }, { id: "top-1", count: 2, sales: 1, sold: 50 }]);
    expect(r.places.map((p) => [p.id, p.count, p.sales])).toEqual([["instagram", 7, 2], ["direct", 3, 0], ["tiktok", 0, 1]]);
    expect(r.bars.map((b) => b.value)).toEqual([0, 0, 0, 10]);
  });
  it("still shows the counts when orders can't be read", () => expect(linkResults(counts, null, NOW)).toMatchObject({ visits: 10, sales: 1, orders: 0 }));
  it("reads which card and place an order came from", () => {
    expect(linkOrder(order())).toEqual({ card: "top-1", place: "instagram" });
    expect(linkOrder(order({}, { source: "link_page" }))).toEqual({ card: "top-1", place: "direct" });
    expect(linkOrder(order({ acquisition: undefined }))).toBeNull();
  });
  it("is said in plain words on the order", () => {
    const rows = acquisitionRows(order({}, { source: "link_page" }));
    expect(rows[0]).toEqual({ label: "Came from", value: "Your link page" });
    expect(rows.some((r) => r.value === "top-1")).toBe(false);
  });
});
