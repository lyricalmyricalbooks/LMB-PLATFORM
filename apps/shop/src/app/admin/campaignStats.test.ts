import { describe, expect, it } from "vitest";
import { campaignLink } from "../../shared/campaignLinks";
import { campaignBoard, campaignRate } from "./campaignStats";

const NOW = Date.parse("2026-12-24T17:00:00Z");
const link = (slug: string, days: Record<string, number>, createdAt = "2026-11-01T12:00:00Z") => campaignLink(slug, { name: slug, place: "poster", createdAt, days })!;
const order = (campaign: string, total: number, more: object = {}, medium = "link") => ({ total, paymentStatus: "paid", createdAt: "2026-12-20T17:00:00Z", acquisition: JSON.stringify({ source: "poster", medium, campaign }), ...more });

describe("what each link brought in", () => {
  it("counts the last four weeks of visits and the paid orders that came through it", () => {
    const board = campaignBoard([link("quiet", { "2026-12-23": 30 }), link("market", { "2026-10-01": 50, "2026-12-01": 5, "2026-12-24": 10 })], [
      order("market", 40), order("market", 20, { refundedTotal: 0 }), order("market", 99, { paymentStatus: "unpaid" }), order("market", 99, { isTest: true }),
      order("market", 99, { createdAt: "2026-10-01T12:00:00Z" }), order("market", 99, {}, "email"), order("deleted", 99), { total: 5, paymentStatus: "paid", createdAt: "2026-12-20T17:00:00Z" },
    ], NOW);
    expect(board.rows.map((r) => [r.link.slug, r.visits, r.orders, r.sold])).toEqual([["market", 15, 2, 60], ["quiet", 30, 0, 0]]);
    expect(board.visits).toBe(45);
    expect(board.bars.map((b) => b.value)).toEqual([5, 0, 0, 40]);
  });
  it("leaves out orders from before the link was made: its address may have belonged to another", () => {
    expect(campaignBoard([link("market", {}, "2026-12-22T12:00:00Z")], [order("market", 40)], NOW).rows[0].orders).toBe(0);
  });
  it("says it in plain words", () => {
    expect(campaignRate({ visits: 0, orders: 0 })).toBe("Nobody has opened it yet");
    expect(campaignRate({ visits: 1, orders: 0 })).toBe("1 visit, no orders yet");
    expect(campaignRate({ visits: 212, orders: 14 })).toBe("1 in 15 visits became an order");
    expect(campaignRate({ visits: 2, orders: 3 })).toBe("3 orders from it");
  });
});
