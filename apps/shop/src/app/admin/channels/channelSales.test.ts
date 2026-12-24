// Four weeks of visits and sales by place: which orders count, which source wins, and the weekly bars.
import { describe, expect, it } from "vitest";
import { addDays, shopDayKey } from "../overview/overviewInsights";
import { channelSales, placeOfSource, salesWindow } from "./channelSales";

const NOW = Date.parse("2026-12-24T18:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const order = (fields: any) => ({ id: Math.random().toString(36), total: 40, paymentStatus: "paid", createdAt: ago(2), ...fields }) as any;

describe("sales by place", () => {
  it("knows a place by any of its names", () => {
    expect(placeOfSource("Instagram")).toBe("meta");
    expect(placeOfSource("l.facebook.com")).toBe("meta");
    expect(placeOfSource("bing.com")).toBe("microsoft");
    expect(placeOfSource("newsletter")).toBeUndefined();
    expect(placeOfSource(null)).toBeUndefined();
  });
  it("counts paid orders in the last four weeks, less refunds, best seller first", () => {
    const s = channelSales([
      order({ referralSource: "google" }), order({ referralSource: "pinterest", total: 100, refundedAmountMinor: 2500 }),
      order({ referralSource: "google", paymentStatus: "unpaid" }), order({ referralSource: "google", createdAt: ago(40) }), order({ referralSource: "direct" }),
    ], [], NOW);
    expect(s.rows.map((r) => [r.place.id, r.orders, r.sold])).toEqual([["pinterest", 1, 75], ["google", 1, 40]]);
    expect([s.orders, s.sold]).toEqual([2, 115]);
    expect(s.of("reddit").orders).toBe(0);
  });
  it("trusts where the shopper first came from over the last page they were on", () => {
    const s = channelSales([order({ acquisition: JSON.stringify({ source: "reddit", medium: "cpc" }), referralSource: "google" })], [], NOW);
    expect(s.rows.map((r) => r.place.id)).toEqual(["reddit"]);
  });
  it("puts each day's visits in its week, the last seven days last", () => {
    const { from, to } = salesWindow(NOW);
    expect(to).toBe(shopDayKey(NOW));
    const s = channelSales([], [{ date: from, sources: { instagram: 2, facebook: 1 } }, { date: to, sources: { instagram: 5 } }, { date: addDays(from, -1), sources: { instagram: 99 } }], NOW);
    expect(s.of("meta").bars.map((b) => b.value)).toEqual([3, 0, 0, 5]);
    expect(s.of("meta").visits).toBe(8);
    expect(s.of("meta").bars.at(-1)).toMatchObject({ axis: "Last 7 days", strong: true });
  });
});
